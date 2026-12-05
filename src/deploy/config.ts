export const config = {
  distFolder: "out",
  bucketName: process.env.S3_BUCKET_NAME,
  // Optional: when set, the deploy invalidates this CloudFront distribution after upload.
  cloudfrontDistributionId: process.env.CLOUDFRONT_DISTRIBUTION_ID,
};
