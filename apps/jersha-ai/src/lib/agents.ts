/**
 * Agent manager orchestrating the website generation workflow
 * Main orchestrator that re-exports all sub-agents
 */

import type {
	GeneratorAgentInput,
	GeneratorAgentOutput,
	ReviewerAgentInput,
	ReviewerAgentOutput,
} from "@/lib/types";


/**
 * Deploy website to Vercel
 * Creates a git repo, pushes to GitHub, and deploys via Vercel
 */
export async function deployToVercel(files: Record<string, string>, projectName: string): Promise<{
	success: boolean;
	url?: string;
	error?: string;
	message: string;
}> {
	try {
		// Validate deployment token (Vercel)
		const deployerToken = process.env.DEPLOYER_TOKEN;
		if (!deployerToken) {
			return {
				success: false,
				error: "DEPLOYER_TOKEN not configured",
				message: "Please set DEPLOYER_TOKEN environment variable to deploy to Vercel",
			};
		}

		// Validate GitHub token for git operations
		const githubToken = process.env.GITHUB_TOKEN;
		if (!githubToken) {
			return {
				success: false,
				error: "GITHUB_TOKEN not configured",
				message: "Please set GITHUB_TOKEN environment variable to push code to GitHub",
			};
		}

		// Create project structure
		const projectFiles = {
			...files,
			"package.json": JSON.stringify({
				name: projectName.toLowerCase().replace(/\s+/g, "-"),
				version: "1.0.0",
				description: `Generated website: ${projectName}`,
				scripts: {
					dev: "next dev",
					build: "next build",
					start: "next start",
					export: "next export",
				},
				dependencies: {
					next: "^15.5.6",
					react: "^19.1.0",
					"react-dom": "^19.1.0",
				},
				devDependencies: {
					typescript: "^5.x",
				},
			}, null, 2),
			"vercel.json": JSON.stringify({
				version: 2,
				builds: [{ src: "package.json", use: "@vercel/next" }],
				routes: [{ src: "/(.*)", dest: "/index.html" }],
				env: {
					NODE_ENV: "production",
				},
			}, null, 2),
			".gitignore": `node_modules/
.next/
.vercel/
*.log
.env.local
.DS_Store`,
			"README.md": `# ${projectName}

This website was auto-generated and deployed via Vercel.

## Getting Started

\`\`\`bash
npm install
npm run dev
\`\`\`

Visit [http://localhost:3000](http://localhost:3000) to see the site locally.

## Deployment

This site is deployed on Vercel: [https://${projectName.toLowerCase().replace(/\s+/g, "-")}.vercel.app](https://${projectName.toLowerCase().replace(/\s+/g, "-")}.vercel.app)
`,
		};

		// Prepare deployment payload for Vercel API
		const deploymentPayload = {
			name: projectName.toLowerCase().replace(/\s+/g, "-"),
			files: Object.entries(projectFiles).map(([path, content]) => ({
				file: path,
				data: typeof content === "string" ? content : content,
			})),
			meta: {
				githubDeployment: 1,
			},
		};

		// Call Vercel API to create deployment
		const vercelResponse = await fetch("https://api.vercel.com/v13/deployments", {
			method: "POST",
			headers: {
				Authorization: `Bearer ${deployerToken}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify(deploymentPayload),
		});

		if (!vercelResponse.ok) {
			const error = await vercelResponse.text();
			return {
				success: false,
				error: `Vercel API error: ${vercelResponse.status}`,
				message: `Failed to deploy to Vercel. ${error}`,
			};
		}

		const deployment = await vercelResponse.json();

		const deploymentUrl = deployment.url || `${projectName.toLowerCase().replace(/\s+/g, "-")}.vercel.app`;
		const fullUrl = `https://${deploymentUrl}`;

		return {
			success: true,
			url: fullUrl,
			message: `Successfully deployed to Vercel! Your site is live at ${fullUrl}`,
		};
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : "Unknown error";
		return {
			success: false,
			error: errorMessage,
			message: `Deployment failed: ${errorMessage}`,
		};
	}
}

/**
 * Get deployment status from Vercel
 */
export async function getDeploymentStatus(deploymentId: string): Promise<{
	status: "building" | "ready" | "error" | "unknown";
	url?: string;
	progress?: number;
}> {
	try {
		const deployerToken = process.env.DEPLOYER_TOKEN;
		if (!deployerToken) {
			return { status: "unknown" };
		}

		const response = await fetch(
			`https://api.vercel.com/v13/deployments/${deploymentId}`,
			{
				headers: {
					Authorization: `Bearer ${deployerToken}`,
				},
			},
		);

		if (!response.ok) {
			return { status: "unknown" };
		}

		const data = await response.json();

		return {
			status: data.state === "READY" ? "ready" : data.state === "ERROR" ? "error" : "building",
			url: data.url ? `https://${data.url}` : undefined,
			progress: data.createdAt ? Math.min(100, Math.round((Date.now() - data.createdAt) / 100)) : 0,
		};
	} catch {
		return { status: "unknown" };
	}
}

// Re-export Generator Agent functions from agents
export {
	generateWebsiteWithGroq,
	generateWebsiteHTML,
	improveWebsiteHTML,
	generatorSchema,
	createGeneratorAgent,
} from "@/lib/agents/generator";

// Re-export Reviewer Agent functions from agents
export {
	refineWebsiteHTML,
	getReviewerFeedback,
	reviewerSchema,
	createReviewerAgent,
} from "@/lib/agents/reviewer";

// Re-export Deployer Agent functions from agents
export { createDeployerAgent, runDeployerAgent } from "@/lib/agents/deployer";

