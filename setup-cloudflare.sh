#!/bin/bash

echo "🚀 Setting up Maatara Notes v2.0 with Cloudflare"
echo ""

# Check if wrangler is authenticated
echo "📋 Checking Wrangler authentication..."
if ! wrangler auth login --browser false; then
    echo "❌ Wrangler authentication failed. Please run 'wrangler auth login' manually."
    exit 1
fi

echo "✅ Wrangler authenticated successfully"
echo ""

# Create R2 bucket
echo "📦 Creating R2 bucket for Veritas blocks..."
wrangler r2 bucket create maataranotes-blocks

echo "✅ R2 bucket created"
echo ""

# Deploy the worker
echo "🚀 Deploying Cloudflare Worker..."
wrangler deploy

echo "✅ Worker deployed successfully"
echo ""

# Get the worker URL
WORKER_URL=$(wrangler deploy --dry-run | grep "https://" | head -1)
if [ -z "$WORKER_URL" ]; then
    WORKER_URL="https://maataranotesv2.your-subdomain.workers.dev"
fi

echo "🌐 Your worker URL: $WORKER_URL"
echo ""

# Update the App.tsx with the correct worker URL
echo "📝 Updating App.tsx with worker URL..."
sed -i "s|https://maataranotesv2.your-subdomain.workers.dev|$WORKER_URL|g" src/App.tsx

echo "✅ App.tsx updated with worker URL"
echo ""

echo "🎉 Setup complete! Your Maatara Notes app is ready."
echo ""
echo "Next steps:"
echo "1. Run 'npm run dev' to start the development server"
echo "2. Open your browser and create an account"
echo "3. Your Veritas chain will be stored in Cloudflare R2"
echo ""
echo "Happy coding! 🔐"