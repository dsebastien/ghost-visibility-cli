#!/usr/bin/env node

import GhostAdminAPI from '@tryghost/admin-api';
import { checkbox, select, confirm } from '@inquirer/prompts';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Parse command-line arguments
const args = process.argv.slice(2);
const VERBOSE = args.includes('--verbose') || args.includes('-v');

// Logging utilities
function log(message, ...args) {
  if (VERBOSE) {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] ${message}`, ...args);
  }
}

function logHttp(method, endpoint, data) {
  if (VERBOSE) {
    const timestamp = new Date().toISOString();
    console.log(`\n[${timestamp}] HTTP ${method} ${endpoint}`);
    if (data) {
      console.log('Request data:', JSON.stringify(data, null, 2));
    }
  }
}

function logHttpResponse(statusCode, data) {
  if (VERBOSE) {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] Response: ${statusCode}`);
    if (data) {
      console.log('Response data:', JSON.stringify(data, null, 2));
    }
    console.log('');
  }
}

// Load environment variables
log('Loading environment variables from .env file');
dotenv.config({ path: join(__dirname, '.env') });

// Validate required environment variables
if (!process.env.GHOST_URL || !process.env.GHOST_ADMIN_API_KEY) {
  console.error('Error: Missing required environment variables.');
  console.error('Please create a .env file with GHOST_URL and GHOST_ADMIN_API_KEY');
  console.error('See .env.example for reference.');
  process.exit(1);
}

log('Environment variables loaded successfully');
log(`Ghost URL: ${process.env.GHOST_URL}`);

// Initialize Ghost Admin API
log('Initializing Ghost Admin API client');
const api = new GhostAdminAPI({
  url: process.env.GHOST_URL,
  key: process.env.GHOST_ADMIN_API_KEY,
  version: 'v5.0',
});
log('Ghost Admin API client initialized');

async function fetchAllPosts(visibilityFilter) {
  try {
    const allPosts = [];
    let page = 1;
    const limit = 100;
    let hasMore = true;

    console.log('Fetching posts from Ghost...');
    log(`Filter: ${visibilityFilter}`);
    log(`Pagination: ${limit} posts per page`);

    while (hasMore) {
      const params = {
        limit: limit,
        page: page,
        fields: 'id,title,visibility',
        order: 'published_at DESC',
        filter: visibilityFilter,
      };

      log(`Fetching page ${page} with params:`, params);
      logHttp('GET', '/ghost/api/admin/posts', params);

      const startTime = Date.now();
      const response = await api.posts.browse(params);
      const duration = Date.now() - startTime;

      logHttpResponse(200, {
        count: response.length,
        posts: response.map((p) => ({ id: p.id, title: p.title, visibility: p.visibility })),
      });
      log(`Request completed in ${duration}ms`);

      allPosts.push(...response);

      console.log(`  Loaded page ${page} (${response.length} posts)...`);

      // Check if there are more pages
      if (response.length < limit) {
        hasMore = false;
        log('No more pages to fetch');
      } else {
        page++;
        log(`More pages available, moving to page ${page}`);
      }
    }

    console.log('');
    log(`Total posts fetched: ${allPosts.length}`);
    return allPosts;
  } catch (error) {
    console.error('Error fetching posts:', error.message);
    log('Error details:', error);
    if (error.response) {
      console.error('Response:', error.response.body);
      log('Full error response:', error.response);
    }
    process.exit(1);
  }
}

async function askIntention() {
  const choices = [
    {
      name: '🌍 Make posts visible (public)',
      value: 'make-visible',
      description: 'Change posts from members-only/paid to public',
    },
    {
      name: '🔒 Make posts invisible (members-only or paid)',
      value: 'make-invisible',
      description: 'Change posts from public to members-only or paid',
    },
  ];

  try {
    log('Prompting user for intention');
    const intention = await select({
      message: 'What would you like to do?',
      choices,
    });
    log(`User selected intention: ${intention}`);
    return intention;
  } catch (error) {
    if (error.name === 'ExitPromptError') {
      log('User cancelled operation at intention selection');
      console.log('\nOperation cancelled.');
      process.exit(0);
    }
    throw error;
  }
}

function formatVisibility(visibility) {
  const visibilityMap = {
    public: '🌍 Public',
    members: '👥 Members only',
    paid: '💰 Paid members only',
    tiers: '🎯 Specific tiers',
  };
  return visibilityMap[visibility] || visibility;
}

async function selectPosts(posts) {
  if (posts.length === 0) {
    console.log('No posts found.');
    log('No posts available for selection');
    return [];
  }

  log(`Preparing ${posts.length} posts for selection`);
  const choices = posts.map((post) => ({
    name: `${post.title} (${formatVisibility(post.visibility)})`,
    value: post.id,
    checked: false,
  }));

  try {
    log('Prompting user to select posts');
    const selectedIds = await checkbox({
      message: 'Select posts to change visibility (use space to select, enter to confirm):',
      choices,
      pageSize: 15,
    });

    const selectedPosts = posts.filter((post) => selectedIds.includes(post.id));
    log(`User selected ${selectedPosts.length} posts`);
    log(
      'Selected post IDs:',
      selectedPosts.map((p) => p.id)
    );

    return selectedPosts;
  } catch (error) {
    if (error.name === 'ExitPromptError') {
      log('User cancelled operation at post selection');
      console.log('\nOperation cancelled.');
      process.exit(0);
    }
    throw error;
  }
}

async function selectVisibility(intention) {
  let choices;

  log(`Preparing visibility options for intention: ${intention}`);

  if (intention === 'make-visible') {
    // Only public option when making posts visible
    choices = [{ name: '🌍 Public', value: 'public' }];
    log('Visibility options: public only');
  } else {
    // Members and paid options when making posts invisible
    choices = [
      { name: '👥 Members only', value: 'members' },
      { name: '💰 Paid members only', value: 'paid' },
    ];
    log('Visibility options: members, paid');
  }

  try {
    log('Prompting user to select new visibility');
    const visibility = await select({
      message: 'Select new visibility:',
      choices,
    });
    log(`User selected visibility: ${visibility}`);
    return visibility;
  } catch (error) {
    if (error.name === 'ExitPromptError') {
      log('User cancelled operation at visibility selection');
      console.log('\nOperation cancelled.');
      process.exit(0);
    }
    throw error;
  }
}

async function updatePostVisibility(postId, visibility) {
  try {
    log(`Fetching current post data for ${postId}`);
    logHttp('GET', `/ghost/api/admin/posts/${postId}`);

    // First, fetch the post to get the updated_at timestamp
    const startTimeFetch = Date.now();
    const post = await api.posts.read({ id: postId });
    const durationFetch = Date.now() - startTimeFetch;

    logHttpResponse(200, { id: post.id, updated_at: post.updated_at });
    log(`Post fetched in ${durationFetch}ms`);

    // Now update with the current updated_at to prevent conflicts
    const updateData = { id: postId, visibility, updated_at: post.updated_at };
    log(`Updating post ${postId} to visibility: ${visibility}`);
    logHttp('PUT', `/ghost/api/admin/posts/${postId}`, updateData);

    const startTimeUpdate = Date.now();
    await api.posts.edit(updateData, { id: postId });
    const durationUpdate = Date.now() - startTimeUpdate;

    logHttpResponse(200, { id: postId, visibility });
    log(`Post ${postId} updated successfully in ${durationUpdate}ms`);
    return true;
  } catch (error) {
    console.error(`Error updating post ${postId}:`, error.message);
    log(`Error updating post ${postId}:`, error);
    if (error.response) {
      log('Error response:', error.response);
    }
    return false;
  }
}

async function main() {
  log('Starting Ghost Post Visibility Manager');
  if (VERBOSE) {
    console.log('Running in VERBOSE mode\n');
  }

  console.log('=================================');
  console.log('Ghost Post Visibility Manager');
  console.log('=================================\n');

  // Ask user's intention first
  const intention = await askIntention();
  console.log('');

  // Determine filter based on intention
  let visibilityFilter;
  let filterDescription;

  log('Determining filter based on user intention');
  if (intention === 'make-visible') {
    // Load only non-public posts (members, paid, tiers)
    visibilityFilter = 'visibility:[members,paid,tiers]';
    filterDescription = 'non-public posts (members-only, paid, or tiers)';
    log('Filter set to: non-public posts (members, paid, tiers)');
  } else {
    // Load only public posts
    visibilityFilter = 'visibility:public';
    filterDescription = 'public posts';
    log('Filter set to: public posts');
  }

  // Fetch filtered posts
  log(`Starting to fetch ${filterDescription}`);
  const posts = await fetchAllPosts(visibilityFilter);

  if (posts.length === 0) {
    log('No posts found matching the filter');
    console.log(`No ${filterDescription} found. Nothing to change.`);
    return;
  }

  console.log(`Found ${posts.length} ${filterDescription}.\n`);

  // Display current visibility distribution
  log('Calculating visibility distribution');
  const visibilityCounts = posts.reduce((acc, post) => {
    acc[post.visibility] = (acc[post.visibility] || 0) + 1;
    return acc;
  }, {});
  log('Visibility counts:', visibilityCounts);

  console.log('Visibility distribution of loaded posts:');
  Object.entries(visibilityCounts).forEach(([visibility, count]) => {
    console.log(`  ${formatVisibility(visibility)}: ${count}`);
  });
  console.log('');

  // Select posts to modify
  const selectedPosts = await selectPosts(posts);

  if (selectedPosts.length === 0) {
    log('No posts selected by user');
    console.log('No posts selected. Exiting.');
    return;
  }

  console.log(`\nYou selected ${selectedPosts.length} post(s):\n`);
  selectedPosts.forEach((post) => {
    console.log(`  - ${post.title} (${formatVisibility(post.visibility)})`);
  });
  console.log('');

  // Select new visibility based on intention
  const newVisibility = await selectVisibility(intention);

  // Confirm the action
  log('Asking user for confirmation');
  const confirmed = await confirm({
    message: `Are you sure you want to change visibility to "${formatVisibility(newVisibility)}" for ${selectedPosts.length} post(s)?`,
    default: false,
  });

  if (!confirmed) {
    log('User declined confirmation');
    console.log('\nOperation cancelled.');
    return;
  }

  log('User confirmed, starting updates');

  // Update posts
  console.log('\nUpdating posts...\n');
  let successCount = 0;
  let failCount = 0;

  log(`Updating ${selectedPosts.length} posts to visibility: ${newVisibility}`);
  for (const post of selectedPosts) {
    const success = await updatePostVisibility(post.id, newVisibility);
    if (success) {
      console.log(`✓ Updated: ${post.title}`);
      successCount++;
    } else {
      console.log(`✗ Failed: ${post.title}`);
      failCount++;
    }
  }

  log(`Update operation completed. Success: ${successCount}, Failed: ${failCount}`);

  console.log(`\n=================================`);
  console.log(`Completed: ${successCount} successful, ${failCount} failed`);
  console.log(`=================================`);
}

// Run the CLI
main().catch((error) => {
  console.error('Unexpected error:', error);
  process.exit(1);
});
