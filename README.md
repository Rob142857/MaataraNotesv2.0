# Maatara Notes v2.0

A personal blockchain-based notes app using Maatara core PQC libraries with Cloudflare R2 storage.

## Features

- **Stateless Authentication**: KEK key derivation from 12-word passphrase
- **Personal Veritas Chain**: Each user gets their own blockchain starting with a genesis block
- **Cloudflare R2 Storage**: Secure, scalable storage for blockchain data
- **AES-GCM Encryption**: Post-quantum encryption for data at rest
- **Search Functionality**: Find notes quickly
- **Manage Chain Features**:
  - Rooms (Multisig on creator's chain)
  - Public Profile (User's chain)
  - Inbox (Send/receive/signing on respective chains)
  - Token Minting (Personal chain)

## Quick Setup

### Prerequisites
- Node.js 18+
- Cloudflare account with Wrangler CLI
- Git

### 1. Clone and Install
```bash
git clone <your-repo>
cd maataranotesv2
npm install
```

### 2. Cloudflare Setup
Run the automated setup script:

**Windows:**
```cmd
setup-cloudflare.bat
```

**Linux/Mac:**
```bash
chmod +x setup-cloudflare.sh
./setup-cloudflare.sh
```

This will:
- Authenticate with Cloudflare
- Create R2 bucket for Veritas blocks
- Deploy the Cloudflare Worker
- Update your app with the correct worker URL

### 3. Manual Setup (Alternative)
If the script doesn't work:

```bash
# Authenticate with Cloudflare
wrangler auth login

# Create R2 bucket
wrangler r2 bucket create maataranotes-blocks

# Deploy worker
wrangler deploy
```

### 4. Development
```bash
npm run dev
```

Open http://localhost:5173 and create your account!

## Architecture

### Veritas Chain Structure
- **Genesis Block**: Created on account creation, stored in R2
- **Note Blocks**: Each note becomes a signed block in your chain
- **Asset Blocks**: Profiles, messages, tokens as blockchain assets
- **Policy Blocks**: Multisig policies for rooms

### Security
- **Dilithium Signatures**: PQC digital signatures
- **AES-GCM Encryption**: Authenticated encryption
- **HKDF Key Derivation**: Secure key generation from passphrase

### Storage
- **Local**: Encrypted keys in localStorage
- **Cloud**: Blocks and assets in Cloudflare R2
- **API**: RESTful endpoints via Cloudflare Worker

## API Endpoints

Your Cloudflare Worker provides:

- `POST /api/blocks` - Store blockchain blocks
- `GET /api/blocks` - Retrieve all blocks
- `GET /api/blocks/{id}` - Get specific block
- `POST /api/policies` - Store multisig policies
- `POST /api/assets/mint` - Mint blockchain assets

## Deployment

### Production Deployment
```bash
# Deploy worker to production
wrangler deploy --env production

# Deploy frontend to Cloudflare Pages
npm run build
wrangler pages deploy dist
```

### Environment Variables
Set these in your Cloudflare dashboard:
- `VERITAS_BLOCKS` - R2 bucket binding

## Development

### Project Structure
```
src/
├── index.ts          # Cloudflare Worker
├── App.tsx           # React frontend
├── main.tsx          # React entry point
└── index.css         # Styles

wrangler.toml         # Cloudflare config
vite.config.ts        # Vite config
```

### Adding Features
1. Update the Worker in `src/index.ts`
2. Add UI components in `src/App.tsx`
3. Test locally with `npm run dev`
4. Deploy with `wrangler deploy`

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test with Cloudflare Worker
5. Submit a pull request

## License

MIT License - see LICENSE file for details.
