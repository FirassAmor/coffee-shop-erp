# Google Cloud Database Reset Job

This document explains how to set up and run the database reset job on Google Cloud Build and Cloud Scheduler.

## Overview

The database reset job (`cloudbuild-db-reset.yaml`):

1. **Connects** to your Cloud SQL instance securely
2. **Drops & recreates** the PostgreSQL database
3. **Runs migrations** using your backend Go code
4. **Seeds data** with test users and sample data

## Prerequisites

- ✅ Backend and frontend already deployed to Cloud Run
- ✅ Cloud SQL instance running
- ✅ Database password stored in Secret Manager
- ✅ `gcloud` CLI installed and authenticated

## Manual Execution

### One-Time Reset

Run the database reset immediately:

```bash
# Make script executable (one time)
chmod +x scripts/db-reset-gcloud.sh

# Run it with your GCP Project ID
./scripts/db-reset-gcloud.sh my-gcp-project-id europe-west1

# Or submit directly using gcloud
gcloud builds submit \
  --config=cloudbuild-db-reset.yaml \
  --substitutions=_REGION="europe-west1",_CLOUD_SQL_INSTANCE="my-project:europe-west1:coffee-shop-erp-db",_REGISTRY_URL="europe-west1-docker.pkg.dev/my-project/coffee-shop-erp" \
  --project="my-project-id" \
  .
```

### Monitor the Job

View the job in the Cloud Console:

```
https://console.cloud.google.com/cloud-build/builds?project=YOUR_PROJECT_ID
```

Or check logs in the terminal:

```bash
gcloud builds log --stream --project=YOUR_PROJECT_ID
```

## Scheduled Execution

To run the database reset on a schedule (e.g., daily at 2 AM), use Cloud Scheduler:

### Step 1: Create a Cloud Scheduler Job

```bash
PROJECT_ID="my-gcp-project"
REGION="europe-west1"

gcloud scheduler jobs create pubsub db-reset-job \
  --location=$REGION \
  --schedule="0 2 * * *" \
  --topic=db-reset-topic \
  --message-body='{"type": "db-reset"}' \
  --project=$PROJECT_ID
```

### Step 2: Create a Pub/Sub Trigger

```bash
# Create topic (if it doesn't exist)
gcloud pubsub topics create db-reset-topic --project=$PROJECT_ID

# Create subscription
gcloud pubsub subscriptions create db-reset-sub \
  --topic=db-reset-topic \
  --push-endpoint="https://cloudbuild.googleapis.com/v1/projects/$PROJECT_ID/triggers/db-reset" \
  --project=$PROJECT_ID
```

### Step 3: Create Cloud Build Trigger (Alternative - Easier)

Use the Cloud Console to create a trigger:

1. Go to Cloud Build → Triggers
2. Click **Create Trigger**
3. Set these values:
   - **Name**: `db-reset-scheduled`
   - **Repository**: Select your repo
   - **Branch**: `main` (or your branch)
   - **Configuration**: `cloudbuild-db-reset.yaml`
4. Click **Create**
5. In the trigger settings, click **Add filter** and set a schedule

### Or Use gcloud to Create the Trigger

```bash
gcloud builds triggers create github \
  --name="db-reset-daily" \
  --repo-name="coffee-shop-erp" \
  --repo-owner="FirassAmor" \
  --build-config="cloudbuild-db-reset.yaml" \
  --project="$PROJECT_ID"
```

## Required Permissions

The Cloud Build service account needs these permissions:

```bash
PROJECT_ID="my-gcp-project"
PROJECT_NUMBER=$(gcloud projects describe $PROJECT_ID --format='value(projectNumber)')
CB_SA="$PROJECT_NUMBER@cloudbuild.gserviceaccount.com"

# Grant Cloud SQL Client
gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:$CB_SA" \
  --role="roles/cloudsql.client"

# Grant Secret Accessor
gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:$CB_SA" \
  --role="roles/secretmanager.secretAccessor"

# Grant Docker push to registry
gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:$CB_SA" \
  --role="roles/artifactregistry.writer"

# Grant Logging
gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:$CB_SA" \
  --role="roles/logging.logWriter"
```

## Configuration Variables

The job uses these substitution variables (defined in `cloudbuild-db-reset.yaml`):

| Variable              | Default                                             | Description                        |
| --------------------- | --------------------------------------------------- | ---------------------------------- |
| `_REGION`             | `europe-west1`                                      | GCP region                         |
| `_CLOUD_SQL_INSTANCE` | `{project}:europe-west1:coffee-shop-erp-db`         | Cloud SQL instance connection name |
| `_DB_USER`            | `coffee_admin`                                      | PostgreSQL username                |
| `_DB_NAME`            | `coffee_shop_erp`                                   | Database name                      |
| `_DB_PASSWORD_SECRET` | `coffee-shop-erp-db-password`                       | Secret Manager secret name         |
| `_REGISTRY_URL`       | `{region}-docker.pkg.dev/{project}/coffee-shop-erp` | Artifact Registry URL              |

Override these when running:

```bash
gcloud builds submit \
  --config=cloudbuild-db-reset.yaml \
  --substitutions=_REGION="us-central1",_DB_NAME="my_custom_db" \
  --project="$PROJECT_ID" \
  .
```

## Troubleshooting

### Cloud Build Job Fails

**Check logs:**

```bash
gcloud builds log BUILD_ID --project=$PROJECT_ID
```

**Common issues:**

| Issue                                 | Solution                                                     |
| ------------------------------------- | ------------------------------------------------------------ |
| "Permission denied" on Secret Manager | Grant `roles/secretmanager.secretAccessor` to Cloud Build SA |
| "Cloud SQL Proxy timeout"             | Ensure Cloud SQL instance is running; increase timeout       |
| "psql: command not found"             | The base image doesn't have psql; will be added in next step |
| "Backend image not found"             | Rebuild backend with `cloudbuild.yaml` first                 |

### psql Not Available

If `psql` is missing in the Cloud Build image, we can either:

1. **Use Cloud SQL Admin API** (recommended - no proxy needed):

```bash
gcloud sql databases create $DB_NAME --instance=coffee-shop-erp-db --project=$PROJECT_ID
```

2. **Use a different base image** with postgres client tools

### Database Still Has Old Data

Run the reset again:

```bash
./scripts/db-reset-gcloud.sh $PROJECT_ID
```

## Safety Features

✅ **Confirmation Required** - The script asks for confirmation before resetting  
✅ **Logging** - All actions are logged in Cloud Build and Cloud Logging  
✅ **Reversible** - You can restore from Cloud SQL backup  
✅ **Scheduled** - Use Cloud Scheduler for controlled timing

## Backup Before Reset (Optional)

To backup before running:

```bash
# Export database
gcloud sql export sql coffee-shop-erp-db \
  gs://my-backup-bucket/coffee-shop-erp-$(date +%Y%m%d-%H%M%S).sql \
  --project=$PROJECT_ID

# Or export from Cloud SQL instance directly in Cloud Console
```

## Next Steps

1. ✅ Update configuration variables in `cloudbuild-db-reset.yaml` for your project
2. ✅ Test manually first: `./scripts/db-reset-gcloud.sh my-project`
3. ✅ Grant required IAM permissions (see above)
4. ✅ Set up Cloud Scheduler trigger for automatic resets (optional)
5. ✅ Monitor the first job run in Cloud Build console

## References

- [Cloud Build Documentation](https://cloud.google.com/build/docs)
- [Cloud SQL Proxy](https://cloud.google.com/sql/docs/postgres/sql-proxy)
- [Cloud Scheduler](https://cloud.google.com/scheduler/docs)
- [Secret Manager](https://cloud.google.com/secret-manager/docs)
