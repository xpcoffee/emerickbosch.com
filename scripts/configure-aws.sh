#!/usr/bin/env bash
#
# One-off AWS setup for edge compression, caching and deploy-time invalidation.
#
#   1. CloudFront default behaviour: Compress objects automatically = on,
#      cache policy = Managed-CachingOptimized (honours the Cache-Control headers
#      the deploy script now sets).
#   2. CodeBuild service role: allow cloudfront:CreateInvalidation on the distribution.
#
# Usage:
#   scripts/configure-aws.sh            # preview only, changes nothing
#   scripts/configure-aws.sh --apply    # make the changes
#
# Options (env vars):
#   AWS_PROFILE                  which credentials to use (as for any AWS CLI call)
#   CLOUDFRONT_DISTRIBUTION_ID   default: E39D7N4LGIHOR2
#   CODEBUILD_PROJECT            default: the CodeBuild project whose source mentions "emerickbosch"
#
# Requires: aws CLI v2, jq. Safe to re-run: it skips anything already in place.
set -euo pipefail

APPLY=false
[[ "${1:-}" == "--apply" ]] && APPLY=true

DIST_ID="${CLOUDFRONT_DISTRIBUTION_ID:-E39D7N4LGIHOR2}"
POLICY_NAME="emerickbosch-deploy-cloudfront-invalidation"

for bin in aws jq; do
  command -v "$bin" >/dev/null || { echo "Missing $bin" >&2; exit 1; }
done

say() { printf '\n== %s\n' "$*"; }
if $APPLY; then say "Mode: APPLY"; else say "Mode: preview (run with --apply to make changes)"; fi

ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
echo "Account: $ACCOUNT_ID, distribution: $DIST_ID"

# ---------------------------------------------------------------------------
say "1. CloudFront default behaviour"

OPTIMIZED_ID=$(aws cloudfront list-cache-policies --type managed \
  --query "CachePolicyList.Items[?CachePolicy.CachePolicyConfig.Name=='Managed-CachingOptimized'].CachePolicy.Id | [0]" \
  --output text)
[[ -n "$OPTIMIZED_ID" && "$OPTIMIZED_ID" != "None" ]] || { echo "Could not find Managed-CachingOptimized" >&2; exit 1; }

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

aws cloudfront get-distribution-config --id "$DIST_ID" > "$WORK/current.json"
ETAG=$(jq -r '.ETag' "$WORK/current.json")
jq '.DistributionConfig' "$WORK/current.json" > "$WORK/config.json"

CUR_COMPRESS=$(jq -r '.DefaultCacheBehavior.Compress' "$WORK/config.json")
CUR_POLICY=$(jq -r '.DefaultCacheBehavior.CachePolicyId // "none (legacy cache settings)"' "$WORK/config.json")
echo "Compress:     $CUR_COMPRESS -> true"
echo "Cache policy: $CUR_POLICY -> $OPTIMIZED_ID (Managed-CachingOptimized)"

if [[ "$CUR_COMPRESS" == "true" && "$CUR_POLICY" == "$OPTIMIZED_ID" ]]; then
  echo "Already configured, skipping."
else
  # A cache policy can't be combined with the legacy TTL/forwarding settings, so drop them.
  jq --arg policy "$OPTIMIZED_ID" '
    .DefaultCacheBehavior.Compress = true
    | .DefaultCacheBehavior.CachePolicyId = $policy
    | del(.DefaultCacheBehavior.ForwardedValues,
          .DefaultCacheBehavior.MinTTL,
          .DefaultCacheBehavior.DefaultTTL,
          .DefaultCacheBehavior.MaxTTL)
  ' "$WORK/config.json" > "$WORK/new.json"

  if $APPLY; then
    aws cloudfront update-distribution --id "$DIST_ID" --if-match "$ETAG" \
      --distribution-config "file://$WORK/new.json" \
      --query 'Distribution.Status' --output text
    echo "Updated. CloudFront takes a few minutes to roll this out (status: InProgress -> Deployed)."
  else
    echo "Would update the distribution (diff of the default behaviour):"
    diff <(jq -S '.DefaultCacheBehavior' "$WORK/config.json") \
         <(jq -S '.DefaultCacheBehavior' "$WORK/new.json") || true
  fi
fi

# ---------------------------------------------------------------------------
say "2. CodeBuild role permission for invalidation"

PROJECT="${CODEBUILD_PROJECT:-}"
if [[ -z "$PROJECT" ]]; then
  PROJECTS=$(aws codebuild list-projects --query 'projects' --output json | jq -r '.[]')
  for p in $PROJECTS; do
    if aws codebuild batch-get-projects --names "$p" \
        --query 'projects[0].[source.location, name]' --output text | grep -qi emerickbosch; then
      PROJECT="$p"
      break
    fi
  done
fi
[[ -n "$PROJECT" ]] || { echo "No CodeBuild project found; set CODEBUILD_PROJECT=<name> and re-run." >&2; exit 1; }

ROLE_ARN=$(aws codebuild batch-get-projects --names "$PROJECT" --query 'projects[0].serviceRole' --output text)
ROLE_NAME="${ROLE_ARN##*/}"
DIST_ARN="arn:aws:cloudfront::${ACCOUNT_ID}:distribution/${DIST_ID}"
echo "Project: $PROJECT"
echo "Role:    $ROLE_NAME"
echo "Grant:   cloudfront:CreateInvalidation on $DIST_ARN (inline policy $POLICY_NAME)"

POLICY_DOC=$(jq -n --arg arn "$DIST_ARN" '{
  Version: "2012-10-17",
  Statement: [{ Effect: "Allow", Action: "cloudfront:CreateInvalidation", Resource: $arn }]
}')

if aws iam get-role-policy --role-name "$ROLE_NAME" --policy-name "$POLICY_NAME" >/dev/null 2>&1; then
  echo "Policy already present; it will be overwritten with the same content."
fi

if $APPLY; then
  aws iam put-role-policy --role-name "$ROLE_NAME" --policy-name "$POLICY_NAME" \
    --policy-document "$POLICY_DOC"
  echo "Policy attached."
else
  echo "Would attach:"
  echo "$POLICY_DOC"
fi

say "Done"
if $APPLY; then
  echo "Next: run a deploy so every file is re-uploaded with Cache-Control headers."
else
  echo "Nothing was changed. Re-run with --apply."
fi
