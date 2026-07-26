#!/bin/bash
# FARZii Deployment Script for AWS App Runner
set -e

PROFILE="campuskart"
REGION="ap-south-1"
ECR_REGISTRY="272388158171.dkr.ecr.ap-south-1.amazonaws.com"
IMAGE_NAME="campuskart"
SERVICE_ARN="arn:aws:apprunner:ap-south-1:272388158171:service/campuskart/2fef7a141aac475386c58c191838680d"

echo "========================================="
echo "🚀 Starting FARZii deployment to AWS..."
echo "========================================="

# 1. Login to ECR
echo "🔑 Logging in to AWS ECR..."
aws ecr get-login-password --region $REGION --profile $PROFILE | docker login --username AWS --password-stdin $ECR_REGISTRY

# 2. Build Docker Image
echo "📦 Building Docker image for linux/amd64 (Next.js standalone)..."
docker build --platform linux/amd64 -t $IMAGE_NAME:latest .

# 3. Tag Docker Image
echo "🏷️ Tagging image..."
docker tag $IMAGE_NAME:latest $ECR_REGISTRY/$IMAGE_NAME:latest

# 4. Push to ECR
echo "📤 Pushing image to ECR..."
docker push $ECR_REGISTRY/$IMAGE_NAME:latest

# 5. Deploy to App Runner
echo "⚡ Triggering App Runner service deployment..."
DEPLOY_INFO=$(aws apprunner start-deployment --service-arn $SERVICE_ARN --profile $PROFILE)

echo "========================================="
echo "🎉 Deployment successfully triggered!"
echo "========================================="
echo "$DEPLOY_INFO"
