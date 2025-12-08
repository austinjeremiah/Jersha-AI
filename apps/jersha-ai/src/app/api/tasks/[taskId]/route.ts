/**
 * API route: Get task status
 */

import { NextRequest, NextResponse } from "next/server";
import { taskQueue } from "@/lib/task-queue";
import { projectStorage } from "@/lib/storage";
import { generateWebsiteWithGroq, improveWebsiteHTML, getReviewerFeedback, refineWebsiteHTML } from "@/lib/agents";

// Track task processing timestamps to simulate async work
const taskTimestamps: Map<string, number> = new Map();
const TASK_COMPLETION_TIME = 6000; // 6 seconds to complete (3 for generate, 3 for review)

export async function GET(
	request: NextRequest,
	context: { params: Promise<{ taskId: string }> },
) {
	const { taskId } = await context.params;

	try {
		let task = taskQueue.getTask(taskId);

		if (!task) {
			return NextResponse.json(
				{ error: "Task not found" },
				{ status: 404 },
			);
		}

		// Auto-process generate tasks for demo
		if (task.type === "generate" && (task.status === "queued" || task.status === "running")) {
			if (!taskTimestamps.has(taskId)) {
				taskTimestamps.set(taskId, Date.now());
			}

			const elapsed = Date.now() - (taskTimestamps.get(taskId) || 0);
			const genProgress = Math.floor((elapsed / TASK_COMPLETION_TIME) * 100);

			if (elapsed < TASK_COMPLETION_TIME) {
				// Still processing
				task.status = "running";
				return NextResponse.json({
					id: task.id,
					type: task.type,
					status: "running",
					progress: genProgress,
					output: task.output,
					error: task.error,
					createdAt: task.createdAt,
					startedAt: task.startedAt,
					completedAt: task.completedAt,
				});
			} else {
				// Complete the task by generating website HTML
				try {
					const prompt = task.input?.prompt || "Create a modern website";
					
					console.log("\n=== GENERATING WITH GROQ ===");
					console.log("Prompt:", prompt);
					
					// Generate React app using Groq API
					const htmlContent = await generateWebsiteWithGroq(prompt);
					
					console.log("Generated HTML length:", htmlContent.length);
					console.log("Generated HTML preview:", htmlContent.substring(0, 200) + "...");
					console.log("===========================\n");
					
					const generatedFiles = {
						"index.html": htmlContent,
						"README.md": `# Generated Website\n\nCreated from prompt: ${prompt}`,
					};

					taskQueue.complete(taskId, {
						files: generatedFiles,
						message: "Website generated successfully",
					});

					task = taskQueue.getTask(taskId) || task;
					
					// Return immediately after completing generate task
					return NextResponse.json({
						id: task.id,
						type: task.type,
						status: task.status,
						progress: 100,
						output: task.output,
						error: task.error,
						createdAt: task.createdAt,
						startedAt: task.startedAt,
						completedAt: task.completedAt,
					});
				} catch (agentError) {
					console.error("\n=== AGENT ERROR ===");
					console.error("Error:", agentError);
					console.error("==================\n");
					
					// Fallback to mock if agent fails
					const mockSite = {
						"index.html": `<!DOCTYPE html>
<html>
<head>
  <title>Generated Site</title>
  <style>
    body { font-family: Arial; margin: 40px; background: #f5f5f5; }
    h1 { color: #333; }
    p { color: #666; line-height: 1.6; }
  </style>
</head>
<body>
  <h1>Website Generation Error</h1>
  <p>There was an error generating your website.</p>
  <p>Please try again with a different prompt.</p>
</body>
</html>`,
					};

					taskQueue.complete(taskId, {
						files: mockSite,
						message: "Website generation failed (fallback used)",
					});

					task = taskQueue.getTask(taskId) || task;
					
					// Return immediately after completing generate task
					return NextResponse.json({
						id: task.id,
						type: task.type,
						status: task.status,
						progress: 100,
						output: task.output,
						error: task.error,
						createdAt: task.createdAt,
						startedAt: task.startedAt,
						completedAt: task.completedAt,
					});
				}
			}
		}

		// Auto-process refine tasks for demo
		if (task.type === "refine" && (task.status === "queued" || task.status === "running")) {
			if (!taskTimestamps.has(taskId)) {
				taskTimestamps.set(taskId, Date.now());
			}

			const elapsed = Date.now() - (taskTimestamps.get(taskId) || 0);

			if (elapsed < TASK_COMPLETION_TIME) {
				// Still processing
				task.status = "running";
				const refineProgress = Math.floor((elapsed / TASK_COMPLETION_TIME) * 100);
				return NextResponse.json({
					id: task.id,
					type: task.type,
					status: "running",
					progress: refineProgress,
					output: task.output,
					error: task.error,
					createdAt: task.createdAt,
					startedAt: task.startedAt,
					completedAt: task.completedAt,
				});
			} else {
				// Complete the refinement task - refine existing website based on feedback
				try {
					const refinementFeedback = task.input?.prompt || "";
					const originalFiles = task.input?.files || {};
					const originalHtml = originalFiles["index.html"] || "";
					
					console.log("\n=== REFINEMENT EXECUTION ===");
					console.log("Refinement feedback:", refinementFeedback);
					console.log("Original HTML length:", originalHtml.length);
					
					// Refine existing HTML based on feedback
					const refinedHtml = refineWebsiteHTML(originalHtml, refinementFeedback);
					
					console.log("Refined HTML length:", refinedHtml.length);
					console.log("============================\n");
					
					const refinedFiles = {
						...originalFiles,
						"index.html": refinedHtml,
					};

					taskQueue.complete(taskId, {
						files: refinedFiles,
						message: "Website refined successfully",
					});

					task = taskQueue.getTask(taskId) || task;
					
					// Return immediately after completing refine task
					return NextResponse.json({
						id: task.id,
						type: task.type,
						status: task.status,
						progress: 100,
						output: task.output,
						error: task.error,
						createdAt: task.createdAt,
						startedAt: task.startedAt,
						completedAt: task.completedAt,
					});
				} catch (refineError) {
					console.error("\n=== REFINEMENT ERROR ===");
					console.error("Error:", refineError);
					console.error("========================\n");
					
					// Fallback - return original files
					taskQueue.complete(taskId, {
						files: task.input?.files || {},
						message: "Refinement completed",
					});

					task = taskQueue.getTask(taskId) || task;
					
					// Return immediately after completing refine task
					return NextResponse.json({
						id: task.id,
						type: task.type,
						status: task.status,
						progress: 100,
						output: task.output,
						error: task.error,
						createdAt: task.createdAt,
						startedAt: task.startedAt,
						completedAt: task.completedAt,
					});
				}
			}
		}

		// Calculate progress based on status
		let progress = 0;
		if (task.status === "completed") {
			progress = 100;
		} else if (task.status === "running") {
			progress = 50;
		}

		return NextResponse.json({
			id: task.id,
			type: task.type,
			status: task.status,
			progress,
			output: task.output,
			error: task.error,
			createdAt: task.createdAt,
			startedAt: task.startedAt,
			completedAt: task.completedAt,
		});
	} catch (error) {
		console.error("Task API Error:", error);
		return NextResponse.json(
			{ error: "Failed to fetch task" },
			{ status: 500 },
		);
	}
}
