/**
 * Welcome to Cloudflare Workers! This is your first worker.
 *
 * - Run `npm run dev` in your terminal to start a development server
 * - Open a browser tab at http://localhost:8787 to see your worker in action
 * - Run `wrangler deploy` to publish your worker
 *
 * Learn more at https://developers.cloudflare.com/workers/
 */

export interface Env {
	VERITAS_BLOCKS: R2Bucket;
}

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
		const url = new URL(request.url);

		// Handle CORS
		if (request.method === 'OPTIONS') {
			return new Response(null, {
				headers: {
					'Access-Control-Allow-Origin': '*',
					'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
					'Access-Control-Allow-Headers': 'Content-Type',
				},
			});
		}

		// API routes
		if (url.pathname.startsWith('/api/')) {
			const path = url.pathname.replace('/api/', '');

			if (path === 'blocks' && request.method === 'POST') {
				return await handleStoreBlock(request, env);
			}

			if (path === 'blocks' && request.method === 'GET') {
				return await handleGetBlocks(request, env);
			}

			if (path.startsWith('blocks/') && request.method === 'GET') {
				const blockId = path.replace('blocks/', '');
				return await handleGetBlock(blockId, env);
			}

			if (path === 'policies' && request.method === 'POST') {
				return await handleStorePolicy(request, env);
			}

			if (path === 'assets/mint' && request.method === 'POST') {
				return await handleMintAsset(request, env);
			}
		}

		return new Response('Not Found', { status: 404 });
	},
};

async function handleStoreBlock(request: Request, env: Env): Promise<Response> {
	try {
		const block = await request.json();

		// Store block in R2
		const blockKey = `blocks/${block.index}.json`;
		await env.VERITAS_BLOCKS.put(blockKey, JSON.stringify(block));

		return new Response(JSON.stringify({ success: true, blockId: block.index }), {
			headers: {
				'Content-Type': 'application/json',
				'Access-Control-Allow-Origin': '*',
			},
		});
	} catch (error) {
		return new Response(JSON.stringify({ error: error.message }), {
			status: 500,
			headers: {
				'Content-Type': 'application/json',
				'Access-Control-Allow-Origin': '*',
			},
		});
	}
}

async function handleGetBlocks(request: Request, env: Env): Promise<Response> {
	try {
		const objects = await env.VERITAS_BLOCKS.list();
		const blocks = [];

		for (const object of objects.objects) {
			if (object.key.startsWith('blocks/')) {
				const block = await env.VERITAS_BLOCKS.get(object.key);
				if (block) {
					blocks.push(JSON.parse(await block.text()));
				}
			}
		}

		return new Response(JSON.stringify(blocks), {
			headers: {
				'Content-Type': 'application/json',
				'Access-Control-Allow-Origin': '*',
			},
		});
	} catch (error) {
		return new Response(JSON.stringify({ error: error.message }), {
			status: 500,
			headers: {
				'Content-Type': 'application/json',
				'Access-Control-Allow-Origin': '*',
			},
		});
	}
}

async function handleGetBlock(blockId: string, env: Env): Promise<Response> {
	try {
		const blockKey = `blocks/${blockId}.json`;
		const block = await env.VERITAS_BLOCKS.get(blockKey);

		if (!block) {
			return new Response(JSON.stringify({ error: 'Block not found' }), {
				status: 404,
				headers: {
					'Content-Type': 'application/json',
					'Access-Control-Allow-Origin': '*',
				},
			});
		}

		return new Response(await block.text(), {
			headers: {
				'Content-Type': 'application/json',
				'Access-Control-Allow-Origin': '*',
			},
		});
	} catch (error) {
		return new Response(JSON.stringify({ error: error.message }), {
			status: 500,
			headers: {
				'Content-Type': 'application/json',
				'Access-Control-Allow-Origin': '*',
			},
		});
	}
}

async function handleStorePolicy(request: Request, env: Env): Promise<Response> {
	try {
		const { policy, attestations } = await request.json();

		// Store policy in R2
		const policyKey = `policies/${Date.now()}.json`;
		await env.VERITAS_BLOCKS.put(policyKey, JSON.stringify({ policy, attestations }));

		return new Response(JSON.stringify({ success: true }), {
			headers: {
				'Content-Type': 'application/json',
				'Access-Control-Allow-Origin': '*',
			},
		});
	} catch (error) {
		return new Response(JSON.stringify({ error: error.message }), {
			status: 500,
			headers: {
				'Content-Type': 'application/json',
				'Access-Control-Allow-Origin': '*',
			},
		});
	}
}

async function handleMintAsset(request: Request, env: Env): Promise<Response> {
	try {
		const { header, asset, attestations } = await request.json();

		// Store asset in R2
		const assetKey = `assets/${asset.id}.json`;
		await env.VERITAS_BLOCKS.put(assetKey, JSON.stringify({ header, asset, attestations }));

		return new Response(JSON.stringify({ success: true }), {
			headers: {
				'Content-Type': 'application/json',
				'Access-Control-Allow-Origin': '*',
			},
		});
	} catch (error) {
		return new Response(JSON.stringify({ error: error.message }), {
			status: 500,
			headers: {
				'Content-Type': 'application/json',
				'Access-Control-Allow-Origin': '*',
			},
		});
	}
}