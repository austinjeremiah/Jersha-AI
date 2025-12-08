import { config } from "dotenv";
import { z } from "zod";

config();

/**
 * Environment variable schema definition for the simple agent.
 *
 * Defines and validates required environment variables including:
 * - ADK_DEBUG: Optional debug mode flag (defaults to "false")
 * - GROQ_API_KEY: Required API key for Groq model access
 * - LLM_MODEL: Model to use (defaults to "llama-3.1-8b-instant")
 */
export const envSchema = z.object({
	ADK_DEBUG: z.coerce.boolean().default(false),
	GROQ_API_KEY: z.string().min(1, "GROQ_API_KEY cannot be empty"),
	LLM_MODEL: z.string().default("llama-3.1-8b-instant"),
	DEPLOYER_TOKEN: z.string().optional(),
	GITHUB_TOKEN: z.string().optional(),
});

/**
 * Validated environment variables parsed from process.env.
 * Throws an error if required environment variables are missing or invalid.
 */
export const env = envSchema.parse(process.env);
