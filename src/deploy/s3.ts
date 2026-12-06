import ora from "ora";
import chalk from "chalk";
import {
  type ObjectIdentifier,
  type PutObjectCommandOutput,
  S3,
} from "@aws-sdk/client-s3";
import { fromIni } from "@aws-sdk/credential-provider-ini";
import { CloudFront } from "@aws-sdk/client-cloudfront";
import mime from "mime-types";
import fs, { createReadStream } from "fs";
import path from "path";
import { config } from "./config";

const getS3Config = () => {
  const credentials = process.env.AWS_PROFILE
    ? fromIni({
        profile: process.env.AWS_PROFILE,
      })
    : undefined;

  const logger = process.env.MUTE_AWS_LOGGER
    ? {
        trace: () => {
          /* noop */
        },
        debug: () => {
          /* noop */
        },
        info: () => {
          /* noop */
        },
        warn: () => {
          /* noop */
        },
        error: () => {
          /* noop */
        },
      }
    : undefined;

  const region = process.env.AWS_REGION;

  return {
    credentials,
    region,
    logger,
  };
};

// recursive collection of files
async function getFiles(dir: string): Promise<string[]> {
  const dirents = fs.readdirSync(dir, { withFileTypes: true });
  const files = await Promise.all(
    dirents.map((dirent) => {
      const res = path.resolve(dir, dirent.name);
      return dirent.isDirectory() ? getFiles(res) : [res];
    }),
  );
  return Array.prototype.concat(...files) as string[];
}

async function collectFilesToDeploy() {
  const fileSpinner = ora("Collecting files to deploy").start();
  const files = await getFiles(config.distFolder);
  fileSpinner.stopAndPersist({
    text: `${files.length} local files`,
    symbol: "📦",
  });
  return files;
}

/**
 * Enables site routes to work as expected; otherwise you need to add .html to everything
 */
function removeHtmlSuffix(fileName: string) {
  // root files that bucket hosting points to
  if (fileName.endsWith("index.html") || fileName.endsWith("404.html")) {
    return fileName;
  }
  if (fileName.endsWith(".html")) {
    return fileName.substring(0, fileName.length - ".html".length);
  }
  return fileName;
}

/**
 * Cache policy per file. CloudFront (with a cache policy that honours origin headers,
 * e.g. the managed CachingOptimized policy) and browsers both follow these.
 * - Next's hashed build output never changes under the same name: cache for a year.
 * - Pages and feeds change on every deploy: browsers revalidate, CloudFront keeps 5 minutes.
 * - Everything else (images, icons): one day.
 */
export function getCacheControl(relativePath: string) {
  const normalised = relativePath.split(path.sep).join("/");
  if (normalised.startsWith("_next/static/")) {
    return "public, max-age=31536000, immutable";
  }
  if (/\.(html|xml|json|txt)$/.test(normalised) || !path.extname(normalised)) {
    return "public, max-age=0, s-maxage=300, must-revalidate";
  }
  return "public, max-age=86400";
}

const deploy = async () => {
  const s3 = new S3(getS3Config());
  const spinner = ora("Deploying site to S3").start();

  const listBucketObjectKeys = async (
    symbol = "🔎",
  ): Promise<ObjectIdentifier[]> => {
    const bucketContentsSpinner = ora("Listing bucket contents").start();
    const bucketObjects: ObjectIdentifier[] = [];

    let response = await s3.listObjectsV2({ Bucket: config.bucketName });

    while (true) {
      if (!response.Contents || response.Contents.length === 0) {
        break;
      }

      const keys =
        response.Contents.map((object) =>
          object?.Key ? { Key: object.Key } : undefined,
        ).filter((key) => key !== undefined) ?? [];
      bucketObjects.push(...keys);

      if (response.IsTruncated) {
        response = await s3.listObjectsV2({
          Bucket: config.bucketName,
          ContinuationToken: response.ContinuationToken,
        });
      } else {
        break;
      }
    }

    bucketContentsSpinner.stopAndPersist({
      text: `${bucketObjects.length} objects in S3`,
      symbol,
    });
    return bucketObjects;
  };

  /**
   * Note: this is a batch action and it is eventually consistent.
   * If you upload while this is stil happening it will delete your newly uploaded files!
   * We need to poll the bucket until it is empty before continuing.
   */
  async function emptyBucket(objectsToDelete: ObjectIdentifier[]) {
    const emptyBucketSpinner = ora("Deleting bucket contents").start();

    s3.deleteObjects({
      Bucket: config.bucketName,
      Delete: { Objects: objectsToDelete },
    }).catch((err) => {
      console.error(chalk.redBright(err));
      emptyBucketSpinner.fail("Error emptying bucket");
      process.exit(1);
    });

    emptyBucketSpinner.text = "Waiting for bucket to empty...";
    let waits = 3;
    while ((await listBucketObjectKeys("🧹")).length != 0) {
      if (waits === 0) {
        spinner.fail("Bucket still not empty. Bailing out");
        process.exit(1);
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
      waits--;
    }

    emptyBucketSpinner.succeed("Bucket emptied");
  }

  const uploadFile = async (filePath: string, retry = 0) => {
    const key = removeHtmlSuffix(path.relative(config.distFolder, filePath));

    const opts = {
      Key: key,
      Bucket: config.bucketName,
      Body: createReadStream(filePath),
      ContentType: mime.lookup(filePath) || undefined,
      CacheControl: getCacheControl(path.relative(config.distFolder, filePath)),
    };

    try {
      return await s3.putObject(opts);
    } catch (err) {
      console.log(`error on ${filePath}`);
      // Retry on throttles
      if (err && typeof err == "object" && "name" in err) {
        if (err.name === "SlowDown" && retry < 3) {
          await new Promise((resolve) => setTimeout(resolve, 2 ** retry * 200));
          return await uploadFile(filePath, retry + 1);
        }
      }
      throw err;
    }
  };

  const uploadFiles = async (files: string[]) => {
    const uploadSpinner = ora("Uploading contents").start();

    // explicitly pass the filename in, otherwise the index messes with the retry counter
    const uploads = files.map((fileName) => uploadFile(fileName));

    const results: PutObjectCommandOutput[] = [];
    return Promise.all(uploads)
      .then((promiseResults) => results.push(...promiseResults))
      .then(() => uploadSpinner.succeed("Contents uploaded"))
      .catch((err) => {
        console.error(chalk.redBright(err));
        uploadSpinner.fail("Upload failed");
        process.exit(1);
      });
  };

  const validateUpload = async (expectedFiles: Iterable<string>) => {
    spinner.text = "Validating deployment";
    const objectKeysAfterDeployment = await listBucketObjectKeys("📋");
    const actualFiles = objectKeysAfterDeployment.map(
      (identifier) => identifier.Key,
    );

    const expectedFilesNotInS3 = new Set(expectedFiles);
    const unexpectedFilesInS3 = new Set(actualFiles);
    for (const expectedKey of expectedFilesNotInS3) {
      if (unexpectedFilesInS3.has(expectedKey)) {
        expectedFilesNotInS3.delete(expectedKey);
        unexpectedFilesInS3.delete(expectedKey);
      }
    }

    if (expectedFilesNotInS3.size + unexpectedFilesInS3.size > 0) {
      spinner.warn("Unexpected state after deployment completed");
      console.log({
        unexpectedFilesInS3,
        expectedFilesNotInS3,
      });
      process.exit(1);
    }
  };

  /**
   * Actual deployment
   */
  const files = await collectFilesToDeploy();
  if (files.length === 0) {
    spinner.warn("Could not find any files to upload in: " + config.distFolder);
    process.exit(1);
  }

  const objectsToDelete = await listBucketObjectKeys();
  if (objectsToDelete.length > 0) {
    await emptyBucket(objectsToDelete);
  }

  await uploadFiles(files);

  const expectedFiles = files
    .map((filePath) => path.relative(config.distFolder, filePath))
    .map(removeHtmlSuffix);
  await validateUpload(expectedFiles);

  await invalidateCdn();

  spinner.stopAndPersist({
    symbol: "🚀",
    text: "Deployment complete",
  });
};

/**
 * Clears CloudFront's cache so the new pages are served straight away.
 * Runs only when CLOUDFRONT_DISTRIBUTION_ID is set. A failure is a warning, not a failed
 * deploy: pages are cached at the edge for at most 5 minutes (see getCacheControl).
 */
async function invalidateCdn() {
  const distributionId = config.cloudfrontDistributionId;
  if (!distributionId) {
    return;
  }

  const invalidationSpinner = ora("Invalidating CloudFront cache").start();
  try {
    const cloudfront = new CloudFront(getS3Config());
    const result = await cloudfront.createInvalidation({
      DistributionId: distributionId,
      InvalidationBatch: {
        CallerReference: `deploy-${Date.now()}`,
        Paths: { Quantity: 1, Items: ["/*"] },
      },
    });
    invalidationSpinner.succeed(
      `CloudFront invalidation ${result.Invalidation?.Id ?? ""} started`,
    );
  } catch (err) {
    invalidationSpinner.warn(
      chalk.yellow(`CloudFront invalidation failed: ${String(err)}`),
    );
  }
}

void deploy();
