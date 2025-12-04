# Ghost Post Visibility Manager

A CLI tool to easily manage the visibility settings of your Ghost blog posts. List all posts with their current visibility and bulk update them with an interactive interface.

## Features

- Smart filtering: Choose to make posts visible or invisible, and only load relevant posts
- Efficient pagination: Loads posts in batches of 100 to handle large blogs
- Interactive selection of posts to modify
- Bulk update post visibility (Public, Members only, Paid members only)
- Shows visibility distribution statistics
- Verbose mode for detailed logging and HTTP request tracking
- Confirmation before making changes
- Works with Ghost v5.0+

## Prerequisites

- Node.js 18.0.0 or higher
- Bun (recommended) or npm
- A Ghost blog with Admin API access

## Installation

1. Clone or download this repository

2. Install dependencies with bun:

```bash
bun install
```

Or with npm:

```bash
npm install
```

3. Copy the `.env.example` file to `.env`:

```bash
cp .env.example .env
```

4. Edit `.env` and add your Ghost Admin API credentials:

```env
GHOST_URL=https://your-ghost-site.com
GHOST_ADMIN_API_KEY=your_admin_api_key_here
```

## Getting Your Ghost Admin API Key

1. Log in to your Ghost Admin panel
2. Go to **Settings** → **Integrations**
3. Click **Add custom integration**
4. Give it a name (e.g., "Visibility Manager")
5. Copy the **Admin API Key** and your **API URL**
6. Paste them into your `.env` file

## Usage

Run the CLI:

```bash
bun start
```

Or with npm:

```bash
npm start
```

Or directly with node:

```bash
node index.js
```

### Verbose Mode

For detailed logging including HTTP requests and responses, use the `--verbose` or `-v` flag:

```bash
node index.js --verbose
```

Or:

```bash
node index.js -v
```

This will show:

- Detailed operation logs with timestamps
- HTTP request details (method, endpoint, parameters)
- HTTP response data
- Request duration timing
- Internal decision flow

### Interactive Steps

1. Choose whether you want to make posts visible (public) or invisible (members-only/paid)
2. The tool will fetch only relevant posts in batches of 100 and show visibility statistics
3. Use arrow keys to navigate and spacebar to select posts you want to modify
4. Press Enter to confirm your selection
5. Choose the new visibility level (automatically filtered based on your intention)
6. Confirm the changes
7. The tool will update the selected posts and show the results

## Visibility Options

- **🌍 Public**: Anyone can view the post
- **👥 Members only**: Only logged-in members can view
- **💰 Paid members only**: Only paid/premium members can view

## Development

Format code with Prettier:

```bash
npm run format
```

Or with bun:

```bash
bun run format
```

Check formatting without making changes:

```bash
npm run format:check
```

## License

MIT License - see [LICENSE](LICENSE) file for details

## Troubleshooting

**Error: Missing required environment variables**

- Make sure you've created a `.env` file with valid `GHOST_URL` and `GHOST_ADMIN_API_KEY`

**Error fetching posts**

- Verify your Ghost URL is correct and accessible
- Check that your Admin API Key is valid
- Ensure your Ghost site is running Ghost v5.0 or higher

**Operation cancelled**

- You can press Ctrl+C or Esc to cancel the operation at any time
