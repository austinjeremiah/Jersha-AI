/**
 * Deployer Agent - Autonomous agent that deploys websites to Vercel
 * Uses ADK framework for orchestration
 */

import { AgentBuilder, createTool } from "@iqai/adk";
import { env } from "node:process";
import * as z from "zod";

/**
 * Deploy website files to Vercel
 */
async function deployToVercel(
	files: Record<string, string>,
	projectName: string,
): Promise<{
	success: boolean;
	url?: string;
	error?: string;
	message: string;
	deploymentResult?: {
		url: string;
		deploymentId: string;
	};
}> {
	try {
		const deployerToken = process.env.DEPLOYER_TOKEN;
		const vercelTeamId = process.env.VERCEL_TEAM_ID; // optional
		if (!deployerToken) {
			return {
				success: false,
				error: "Missing DEPLOYER_TOKEN",
				message: "Set DEPLOYER_TOKEN (and optionally VERCEL_TEAM_ID) to enable real Vercel deployments.",
			};
		}

		console.log(`[DeployToVercel] Starting deployment for: ${projectName}`);
		console.log(`[DeployToVercel] Files to deploy:`, Object.keys(files));

		// Ensure project name is valid
		const validProjectName = projectName
			.toLowerCase()
			.replace(/\s+/g, "-")
			.replace(/[^a-z0-9-]/g, "")
			.slice(0, 48);

		if (!validProjectName) {
			return {
				success: false,
				error: "Invalid project name",
				message: "Project name must contain at least one alphanumeric character",
			};
		}

		// Create vercel.json for a static deployment
		const projectFiles: Record<string, string> = {
			...files,
			"vercel.json": JSON.stringify(
				{
					version: 2,
					builds: [
						{
							src: "**",
							use: "@vercel/static",
						},
					],
					headers: [
						{
							source: "/(.*)",
							headers: [
								{ key: "X-Frame-Options", value: "ALLOWALL" },
								{ key: "Content-Security-Policy", value: "frame-ancestors *" },
							],
						},
					],
				},
				null,
				2,
			),
		};

		// Prepare deployment payload for Vercel API
		const deploymentPayload = {
			name: validProjectName,
			files: Object.entries(projectFiles).map(([path, content]) => ({
				file: path,
				data: Buffer.from(typeof content === "string" ? content : String(content)).toString("base64"),
				encoding: "base64",
			})),
			target: "production",
			public: true, // Make deployment publicly accessible
			projectSettings: {
				framework: null,
				buildCommand: null,
				outputDirectory: ".",
				installCommand: null,
				devCommand: null,
				rootDirectory: null,
			},
		};

		// Call Vercel API to create deployment
		console.log(`[DeployToVercel] Calling Vercel API...`);
		const teamSuffix = vercelTeamId ? `?teamId=${vercelTeamId}` : "";
		const vercelResponse = await fetch(`https://api.vercel.com/v13/deployments${teamSuffix}`, {
			method: "POST",
			headers: {
				Authorization: `Bearer ${deployerToken}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify(deploymentPayload),
		});

		console.log(`[DeployToVercel] Vercel API response status: ${vercelResponse.status}`);

		if (!vercelResponse.ok) {
			const error = await vercelResponse.text();
			console.error(`[DeployToVercel] Vercel API error:`, error);
			return {
				success: false,
				error: `Vercel API error: ${vercelResponse.status}`,
				message: `Failed to deploy to Vercel. ${error}`,
			};
		}

		const deployment = await vercelResponse.json();
		console.log(`[DeployToVercel] Deployment response:`, JSON.stringify(deployment, null, 2));

		const deploymentUrl = deployment.url || `${validProjectName}.vercel.app`;
		const fullUrl = `https://${deploymentUrl}`;

		console.log(`[DeployToVercel] ✅ Deployment successful! URL: ${fullUrl}`);

		return {
			success: true,
			url: fullUrl,
			message: `Successfully deployed to Vercel! Your site is live at ${fullUrl}`,
			deploymentResult: {
				url: fullUrl,
				deploymentId: deployment.id || "unknown",
			},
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
async function getDeploymentStatus(deploymentId: string): Promise<{
	status: "building" | "ready" | "error" | "unknown";
	url?: string;
	progress?: number;
}> {
	try {
		const deployerToken = process.env.DEPLOYER_TOKEN;
		const vercelTeamId = process.env.VERCEL_TEAM_ID; // optional
		if (!deployerToken) {
			return { status: "unknown" };
		}

		const teamSuffix = vercelTeamId ? `?teamId=${vercelTeamId}` : "";
		const response = await fetch(
			`https://api.vercel.com/v13/deployments/${deploymentId}${teamSuffix}`,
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

// Deployer Agent Schema
const deployerSchema = z.object({
	projectName: z.string().describe("Project name for deployment"),
	description: z.string().describe("Description of the website"),
	deploymentStrategy: z.enum(["vercel", "auto"]).describe("Where to deploy"),
	features: z.array(z.string()).describe("Features to highlight in deployment"),
});

// Tools for Deployer Agent
const deploymentToolSchema = z.object({
	projectName: z.string(),
	files: z.record(z.string(), z.string()).optional(),
});

const vercelDeployTool = createTool({
	name: "deploy_to_vercel",
	description: "Deploy website to Vercel cloud platform",
	schema: deploymentToolSchema,
	fn: async (input: z.infer<typeof deploymentToolSchema>) => {
		const result = await deployToVercel(input.files || {}, input.projectName);
		return {
			success: result.success,
			url: result.url,
			message: result.message,
			error: result.error,
		};
	},
});

const checkDeploymentTool = createTool({
	name: "check_deployment_status",
	description: "Check the status of a Vercel deployment",
	schema: z.object({
		deploymentId: z.string().describe("Deployment ID to check"),
	}),
	fn: async (input: { deploymentId: string }) => {
		const status = await getDeploymentStatus(input.deploymentId);
		return status;
	},
});

/**
 * Create the Deployer Agent
 */
export async function createDeployerAgent() {
	const { runner } = await AgentBuilder.withModel(
		env.LLM_MODEL || "gemini-2.5-flash",
	)
		.withTools(vercelDeployTool, checkDeploymentTool)
		.withOutputSchema(deployerSchema)
		.build();

	return runner;
}

/**
 * Run the Deployer Agent to deploy a website
 */
export async function runDeployerAgent(
	projectName: string,
	description: string,
	files: Record<string, string>,
): Promise<{
	success: boolean;
	url?: string;
	message: string;
	error?: string;
}> {
	try {
		console.log("\n=== DEPLOYER AGENT STARTED ===");
		console.log(`Project: ${projectName}`);
		console.log(`Description: ${description}`);

		await createDeployerAgent();

		// For this implementation, we'll directly call deployToVercel since the files are already prepared
		const result = await deployToVercel(files, projectName);

		console.log("=== DEPLOYER AGENT COMPLETED ===\n");

		return result;
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : "Unknown error";
		console.error("Deployer Agent Error:", errorMessage);
		return {
			success: false,
			error: errorMessage,
			message: `Deployment failed: ${errorMessage}`,
		};
	}
}
