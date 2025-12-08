/**
 * API route: Create a new task
 */

import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { taskQueue } from "@/lib/task-queue";
import type { AgentTask } from "@/lib/types";

export async function POST(request: NextRequest) {
	try {
		const body = await request.json();
		const { sessionId, type, input } = body;

		if (!sessionId || !type) {
			return NextResponse.json(
				{ error: "sessionId and type are required" },
				{ status: 400 },
			);
		}

		const taskId = uuidv4();
		const task: AgentTask = {
			id: taskId,
			type: type as "generate" | "review" | "refine" | "deploy",
			status: "queued",
			input: {
				...input,
				sessionId, // Pass sessionId in input so it's available throughout the pipeline
			},
			output: undefined,
			error: undefined,
			createdAt: new Date(),
			startedAt: undefined,
			completedAt: undefined,
		};

		console.log("[Tasks API] Creating task:", { taskId, type, sessionId });
		taskQueue.enqueue(task);

		return NextResponse.json({
			success: true,
			taskId: task.id,
			message: `Task created for ${type}`,
		});
	} catch (error) {
		const errorMessage = error instanceof Error ? error.message : "Unknown error";
		console.error("[Tasks API] Error:", error);
		return NextResponse.json(
			{
				error: errorMessage,
				message: "Failed to create task",
			},
			{ status: 500 },
		);
	}
}
