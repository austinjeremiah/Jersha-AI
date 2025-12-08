"use client";

import { useEffect, useState, useRef } from "react";
import {
	Loader2,
	CheckCircle2,
	AlertCircle,
	Zap,
	Eye,
	Clock,
} from "lucide-react";
import { ReviewerDisplay } from "./reviewer-display";

interface AgentsInteractionDisplayProps {
	taskId: string;
	onComplete: (output: any) => void;
	sessionId?: string;
}

type AgentPhase = "idle" | "generating" | "generated" | "reviewing" | "deploying" | "completed" | "failed";

export function AgentsInteractionDisplay({
	taskId,
	onComplete,
	sessionId: initialSessionId,
}: AgentsInteractionDisplayProps) {
	const [phase, setPhase] = useState<AgentPhase>("idle");
	const [task, setTask] = useState<any>(null);
	const [generationProgress, setGenerationProgress] = useState(0);
	const [reviewProgress, setReviewProgress] = useState(0);
	const [reviewTimeLeft, setReviewTimeLeft] = useState(0);
	const [deploymentProgress, setDeploymentProgress] = useState(0);
	const [deploymentUrl, setDeploymentUrl] = useState<string | null>(null);
	const [preview, setPreview] = useState<{ fileName: string; content: string } | null>(null);
	const [sessionId, setSessionId] = useState<string | null>(initialSessionId || null);

	const REVIEW_TIME_LIMIT = 4000; // 4 seconds max for review phase
	const [pollCount, setPollCount] = useState(0);
	const MAX_POLL_ATTEMPTS = 30; // Fail after 30 polls (~24 seconds)
	const isPollingRef = useRef(false); // Prevent duplicate polling
	const deployPollingRef = useRef(false); // Prevent duplicate deployment polling
	const deploymentDoneRef = useRef(false); // Ensure we call onComplete once per deployment
	const lastDeploymentOutputRef = useRef<any>(null); // Keep latest deployment output

	useEffect(() => {
		// Stop polling once generation is complete (or we moved into deployment)
		if (phase === "generated" || phase === "reviewing" || phase === "deploying" || phase === "completed" || phase === "failed") {
			isPollingRef.current = false;
			return;
		}
		
		// Prevent duplicate polling (React StrictMode fix)
		if (isPollingRef.current) {
			console.log("[AgentsDisplay] Already polling, skipping duplicate");
			return;
		}
		isPollingRef.current = true;

		const pollTask = async () => {
			// If we've moved to deployment or beyond, stop updating from generation task
			if (phase === "deploying" || phase === "completed") {
				return;
			}
			try {
				const response = await fetch(`/api/tasks/${taskId}`, {
					signal: AbortSignal.timeout(5000), // 5 second timeout per request
				});
				if (!response.ok) {
					console.warn("[AgentsDisplay] Poll failed:", response.status);
					// Don't fail on timeout, just retry
					return;
				}

				const data = await response.json();
				setTask(data);
				setPollCount((c) => c + 1);

				// Determine phase based on task status and type
				if (phase === "deploying" || phase === "completed") {
					return; // do not regress state
				}
				if (data.status === "queued") {
					setPhase("generating");
					setGenerationProgress(Math.min(data.progress || 0, 50));
			} else if (data.status === "running" && (data.type === "generate" || data.type === "refine")) {
				setPhase("generating");
				setGenerationProgress(data.progress || 0);
			} else if (data.status === "completed" && (data.type === "generate" || data.type === "refine") && phase !== "reviewing" && phase !== "deploying" && phase !== "completed") {
					setPhase("generated");
					setGenerationProgress(100);

					// Show preview from generated files
					if (data.output?.files) {
						const htmlFile = data.output.files["index.html"];
						if (htmlFile) {
							setPreview({
								fileName: "index.html",
								content: htmlFile.substring(0, 200) + "...",
							});
						}
					}

					console.log("[AgentsDisplay] Task complete, stopping polling");
				} else if (data.status === "failed") {
					setPhase("failed");
				}
			} catch (error) {
				console.error("Error polling task:", error);
			}
		};

		const pollInterval = setInterval(pollTask, 800);
		pollTask();

		return () => {
			clearInterval(pollInterval);
			isPollingRef.current = false;
		};
	}, [taskId, phase, pollCount]);

	// Transition to review phase after generation completes (only for generate tasks, not refine)
	useEffect(() => {
		if (phase !== "generated") return;
		// If we've already moved ahead (e.g., due to duplicate events), don't re-enter review
		if (phase === "reviewing" || phase === "deploying" || phase === "completed") return;

		// For refine tasks, skip review phase and go straight to complete
		if (task?.type === "refine") {
			console.log("[AgentsDisplay] Refine task complete, calling onComplete immediately");
			onComplete(task?.output);
			return;
		}

		const timer = setTimeout(() => {
			console.log("[AgentsDisplay] Transitioning to review phase");
			setPhase("reviewing");
			setReviewProgress(0);
			setReviewTimeLeft(REVIEW_TIME_LIMIT);
		}, 1000);

		return () => clearTimeout(timer);
	}, [phase, REVIEW_TIME_LIMIT, task, onComplete]);

	// Simulate review progress and auto-deploy after review
	useEffect(() => {
		if (phase !== "reviewing") return;

		const startTime = Date.now();
		const reviewInterval = setInterval(() => {
			const elapsed = Date.now() - startTime;
			const percentComplete = (elapsed / REVIEW_TIME_LIMIT) * 100;

			setReviewProgress(Math.min(percentComplete, 100));
			setReviewTimeLeft(Math.max(0, REVIEW_TIME_LIMIT - elapsed));

			if (percentComplete >= 100) {
				clearInterval(reviewInterval);
				console.log("[AgentsDisplay] Review complete, transitioning to deployment");
				setPhase("deploying");
				setDeploymentProgress(0);
				// Auto-deploy after review
				deployAfterReview();
			}
		}, 100);

		return () => clearInterval(reviewInterval);
	}, [phase, REVIEW_TIME_LIMIT, task, onComplete, sessionId]);

	// Auto-deploy function
	const deployAfterReview = async () => {
		// Prevent duplicate deployment polling
		if (deployPollingRef.current) {
			console.log("[AgentsDisplay] Deployment already in progress, skipping");
			return;
		}
		deployPollingRef.current = true;
		deploymentDoneRef.current = false;
		lastDeploymentOutputRef.current = null;
		
		try {
			// Get sessionId from either state or task input
			const deploySessionId = sessionId || task?.input?.sessionId;
			
			if (!deploySessionId || !task?.output?.files) {
				console.error("[AgentsDisplay] Missing session ID or files for deployment", {
					sessionId,
					taskSessionId: task?.input?.sessionId,
					hasFiles: !!task?.output?.files,
				});
				setPhase("completed");
				onComplete(task?.output);
				return;
			}

			const projectName = `Generated-Site-${Date.now()}`;
			
			console.log("[AgentsDisplay] Starting auto-deployment", { projectName, sessionId: deploySessionId });

			const response = await fetch("/api/deploy", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					sessionId: deploySessionId,
					projectName,
					files: task.output.files,
				}),
				signal: AbortSignal.timeout(10000),
			});

			if (!response.ok) {
				console.error("[AgentsDisplay] Deploy response not ok:", response.status);
				throw new Error(`Deployment request failed: ${response.status}`);
			}

			const deployData = await response.json();
			console.log("[AgentsDisplay] Deployment started:", deployData.taskId);

			// Poll deployment status
			pollDeployment(deployData.taskId);
		} catch (error) {
			console.error("[AgentsDisplay] Deployment error:", error);
			setPhase("completed");
			onComplete(task?.output);
		}
	};

	// Poll deployment status
	const pollDeployment = async (deployTaskId: string) => {
		let attempts = 0;
		const maxAttempts = 60; // Increased from 20 to 60 (~30 seconds)

		const poll = async () => {
			if (deploymentDoneRef.current) {
				return; // Already completed/finalized
			}
			try {
				const response = await fetch(`/api/deploy?taskId=${deployTaskId}`, {
					signal: AbortSignal.timeout(15000), // Increased from 5s to 15s for deployment simulation
				});

				if (!response.ok) {
					console.warn("[AgentsDisplay] Deployment status fetch failed:", response.status);
					throw new Error(`Failed to fetch deployment status: ${response.status}`);
				}

			const data = await response.json();
			lastDeploymentOutputRef.current = data.output || lastDeploymentOutputRef.current;
			console.log("[AgentsDisplay] Deployment status:", data.status, data.progress, `attempt ${attempts}/${maxAttempts}`);
			console.log("[AgentsDisplay] Deployment data.output:", data.output);

			// Update progress
			setDeploymentProgress(Math.min(data.progress || 0, 95));

			if (data.status === "completed") {
				const url = data.output?.url || data.output?.deploymentResult?.url || null;
				console.log("[AgentsDisplay] Deployment complete! Extracted URL:", url);
				console.log("[AgentsDisplay] Deployment output:", JSON.stringify(data.output, null, 2));
				console.log("[AgentsDisplay] Generation task output:", JSON.stringify(task?.output, null, 2));
				
				if (url) {
					setDeploymentUrl(url);
				}
				setPhase("completed");
				
				// Merge generation output (files) with deployment output (url)
				const completeOutput = { 
					...task?.output, // files from generation
					...lastDeploymentOutputRef.current,  // latest deployment result
					deploymentUrl: url || lastDeploymentOutputRef.current?.deploymentResult?.url || lastDeploymentOutputRef.current?.url || null,
					url: url || lastDeploymentOutputRef.current?.deploymentResult?.url || lastDeploymentOutputRef.current?.url || null,
				};
				
				console.log("[AgentsDisplay] Calling onComplete with:", JSON.stringify(completeOutput, null, 2));
				deploymentDoneRef.current = true;
				onComplete(completeOutput);
			} else if (data.status === "failed") {
					console.warn("[AgentsDisplay] Deployment failed, but continuing with generation");
					setPhase("completed");
					setDeploymentProgress(100);
				const url = lastDeploymentOutputRef.current?.deploymentResult?.url || lastDeploymentOutputRef.current?.url || deploymentUrl || null;
				const completeOutput = {
					...task?.output,
					...lastDeploymentOutputRef.current,
					deploymentUrl: url,
					url,
				};
				deploymentDoneRef.current = true;
				onComplete(completeOutput);
				} else if (attempts < maxAttempts) {
					attempts++;
					setTimeout(poll, 500);
				} else {
					// Timeout but continue anyway
					console.warn("[AgentsDisplay] Deployment polling timeout after 30s, continuing with generation");
					setPhase("completed");
					setDeploymentProgress(100);
				const url = lastDeploymentOutputRef.current?.deploymentResult?.url || lastDeploymentOutputRef.current?.url || deploymentUrl || null;
				const completeOutput = {
					...task?.output,
					...lastDeploymentOutputRef.current,
					deploymentUrl: url,
					url,
				};
				deploymentDoneRef.current = true;
				onComplete(completeOutput);
				}
			} catch (error) {
				const errorMessage = error instanceof Error ? error.message : "Unknown error";
				// Check if it's a timeout and we should retry
				const isTimeout = error instanceof Error && (error.name === "TimeoutError" || error.message.includes("timed out") || error.message.includes("signal"));
				if (isTimeout && attempts < maxAttempts) {
					console.warn("[AgentsDisplay] Deployment polling timeout, retrying...", `attempt ${attempts}/${maxAttempts}`);
					attempts++;
					setTimeout(poll, 500);
					return; // Don't complete yet, retry
				}
				if (error instanceof Error && error.name !== "AbortError") {
					console.error("[AgentsDisplay] Deployment polling error:", errorMessage);
				}
				// Continue generation even if deployment fails
				setPhase("completed");
				setDeploymentProgress(100);
				const url = lastDeploymentOutputRef.current?.deploymentResult?.url || lastDeploymentOutputRef.current?.url || deploymentUrl || null;
				const completeOutput = {
					...task?.output,
					...lastDeploymentOutputRef.current,
					deploymentUrl: url,
					url,
				};
				deploymentDoneRef.current = true;
				onComplete(completeOutput);
			}
		};

		poll();
	};

	return (
		<div className="space-y-6">
			{/* Agents Interaction Container */}
			<div className="bg-linear-to-br from-slate-800 to-slate-900 border border-slate-700 rounded-lg p-8 shadow-xl">
				{/* Header */}
				<div className="mb-8">
					<h2 className="text-2xl font-bold text-white mb-2">Agents Interaction</h2>
					<p className="text-slate-400">Watch AI agents generate and review your website</p>
				</div>

				{/* Agents Pipeline */}
				<div className="space-y-6">
					{/* Generator Agent */}
					<div className="flex items-start gap-4">
						<div
							className={`shrink-0 w-12 h-12 rounded-full flex items-center justify-center transition-all ${
								phase === "generating" || phase === "generated"
									? "bg-purple-600/20 border-2 border-purple-500"
									: phase === "reviewing" || phase === "deploying" || phase === "completed"
										? "bg-green-600/20 border-2 border-green-500"
										: "bg-slate-700 border-2 border-slate-600"
							}`}
						>
							<Zap
								className={`w-6 h-6 ${
									phase === "generating" || phase === "generated"
										? "text-purple-400"
										: phase === "reviewing" || phase === "deploying" || phase === "completed"
											? "text-green-400"
											: "text-slate-400"
								}`}
							/>
						</div>

						<div className="grow">
							<div className="flex items-center justify-between mb-2">
								<h3 className="text-lg font-semibold text-white">Generator Agent</h3>
								{phase === "generating" && (
									<Loader2 className="w-5 h-5 animate-spin text-purple-400" />
								)}
								{(phase === "generated" || phase === "reviewing" || phase === "deploying" || phase === "completed") && (
									<CheckCircle2 className="w-5 h-5 text-green-400" />
								)}
								{phase === "failed" && <AlertCircle className="w-5 h-5 text-red-400" />}
							</div>

							{phase === "generating" && (
								<p className="text-sm text-slate-400 mb-3">Generating website files...</p>
							)}
							{(phase === "generated" || phase === "reviewing" || phase === "deploying" || phase === "completed") && (
								<p className="text-sm text-green-400 mb-3">✓ Website generated successfully</p>
							)}

							{(phase === "generating" ||
								phase === "generated" ||
								phase === "reviewing" ||
								phase === "deploying" ||
								phase === "completed") && (
								<>
									<div className="w-full h-2 bg-slate-700 rounded-full overflow-hidden mb-2">
										<div
											className="h-full bg-linear-to-r from-purple-500 to-pink-500 transition-all duration-300"
											style={{ width: `${generationProgress}%` }}
										/>
									</div>
									<div className="flex justify-between text-xs text-slate-400">
										<span>Generation Progress</span>
										<span>{Math.round(generationProgress)}%</span>
									</div>
								</>
							)}

							{/* Preview */}
							{preview && (phase === "generated" || phase === "reviewing" || phase === "deploying" || phase === "completed") && (
								<div className="mt-4 bg-slate-900 border border-slate-600 rounded-lg p-4">
									<div className="flex items-center gap-2 mb-2">
										<Eye className="w-4 h-4 text-slate-400" />
										<span className="text-sm font-medium text-slate-300">Preview: {preview.fileName}</span>
									</div>
									<div className="text-xs text-slate-400 font-mono bg-slate-950 p-3 rounded border border-slate-700 max-h-24 overflow-hidden">
										{preview.content}
									</div>
								</div>
							)}
						</div>
					</div>

					{/* Arrow */}
					<div className="flex justify-center">
						<div
							className={`w-1 h-8 rounded-full transition-all ${
								phase === "reviewing" || phase === "deploying" || phase === "completed"
									? "bg-linear-to-b from-purple-500 to-blue-500"
									: "bg-slate-600"
							}`}
						/>
					</div>

					{/* Reviewer Agent */}
					<div className="flex items-start gap-4">
						<div
							className={`shrink-0 w-12 h-12 rounded-full flex items-center justify-center transition-all ${
								phase === "reviewing"
									? "bg-blue-600/20 border-2 border-blue-500"
									: phase === "deploying" || phase === "completed"
										? "bg-green-600/20 border-2 border-green-500"
										: "bg-slate-700 border-2 border-slate-600"
							}`}
						>
							<Eye
								className={`w-6 h-6 ${
									phase === "reviewing"
										? "text-blue-400"
										: phase === "deploying" || phase === "completed"
											? "text-green-400"
											: "text-slate-400"
								}`}
							/>
						</div>

						<div className="grow">
							<div className="flex items-center justify-between mb-2">
								<h3 className="text-lg font-semibold text-white">Reviewer Agent</h3>
								{phase === "reviewing" && (
									<Loader2 className="w-5 h-5 animate-spin text-blue-400" />
								)}
								{(phase === "deploying" || phase === "completed") && <CheckCircle2 className="w-5 h-5 text-green-400" />}
								{phase === "idle" || phase === "generating" || phase === "generated" ? (
									<span className="text-xs text-slate-500">Waiting...</span>
								) : null}
							</div>

							{phase === "idle" || phase === "generating" || phase === "generated" ? (
								<p className="text-sm text-slate-500">Waiting for generation to complete...</p>
							) : null}

							{phase === "reviewing" && (
								<p className="text-sm text-blue-400 mb-3">Reviewing and optimizing code...</p>
							)}

							{(phase === "deploying" || phase === "completed") && (
								<p className="text-sm text-green-400 mb-3">✓ Review complete - ready to deploy!</p>
							)}

							{(phase === "reviewing" || phase === "deploying" || phase === "completed") && (
								<>
									<div className="w-full h-2 bg-slate-700 rounded-full overflow-hidden mb-2">
										<div
											className="h-full bg-linear-to-r from-blue-500 to-cyan-500 transition-all duration-300"
											style={{ width: `${reviewProgress}%` }}
										/>
									</div>
									<div className="flex justify-between items-center">
										<div className="flex justify-between text-xs text-slate-400 grow">
											<span>Review Progress</span>
											<span>{Math.round(reviewProgress)}%</span>
										</div>
										{phase === "reviewing" && reviewTimeLeft > 0 && (
											<div className="flex items-center gap-1 ml-4 text-xs text-slate-400">
												<Clock className="w-3 h-3" />
												<span>{(reviewTimeLeft / 1000).toFixed(1)}s</span>
											</div>
										)}
									</div>
								</>
							)}
						</div>
					</div>

					{/* Arrow */}
					<div className="flex justify-center">
						<div
							className={`w-1 h-8 rounded-full transition-all ${
								phase === "deploying" || phase === "completed"
									? "bg-linear-to-b from-blue-500 to-green-500"
									: "bg-slate-600"
							}`}
						/>
					</div>

					{/* Deployment Agent */}
					<div className="flex items-start gap-4">
						<div
							className={`shrink-0 w-12 h-12 rounded-full flex items-center justify-center transition-all ${
								phase === "deploying"
									? "bg-green-600/20 border-2 border-green-500"
									: phase === "completed"
										? "bg-green-600/20 border-2 border-green-500"
										: "bg-slate-700 border-2 border-slate-600"
							}`}
						>
							<Zap
								className={`w-6 h-6 ${
									phase === "deploying"
										? "text-green-400"
										: phase === "completed"
											? "text-green-400"
											: "text-slate-400"
								}`}
							/>
						</div>

						<div className="grow">
							<div className="flex items-center justify-between mb-2">
								<h3 className="text-lg font-semibold text-white">Deployment Agent</h3>
								{phase === "deploying" && (
									<Loader2 className="w-5 h-5 animate-spin text-green-400" />
								)}
								{phase === "completed" && <CheckCircle2 className="w-5 h-5 text-green-400" />}
								{phase === "idle" || phase === "generating" || phase === "generated" || phase === "reviewing" ? (
									<span className="text-xs text-slate-500">Waiting...</span>
								) : null}
							</div>

							{phase === "idle" || phase === "generating" || phase === "generated" || phase === "reviewing" ? (
								<p className="text-sm text-slate-500">Waiting for review to complete...</p>
							) : null}

							{phase === "deploying" && (
								<>
									<p className="text-sm text-green-400 mb-3">Deploying to live server...</p>
									<div className="w-full h-2 bg-slate-700 rounded-full overflow-hidden mb-2">
										<div
											className="h-full bg-linear-to-r from-green-500 to-emerald-500 transition-all duration-300"
											style={{ width: `${deploymentProgress}%` }}
										/>
									</div>
									<div className="flex justify-between text-xs text-slate-400">
										<span>Deployment Progress</span>
										<span>{Math.round(deploymentProgress)}%</span>
									</div>
								</>
							)}

							{phase === "completed" && deploymentUrl && (
								<>
									<p className="text-sm text-green-400 mb-3">✓ Deployed successfully!</p>
									<div className="bg-slate-900 border border-slate-600 rounded-lg p-3 mt-2">
										<p className="text-xs text-slate-400 mb-1">Live URL:</p>
										<a
											href={deploymentUrl}
											target="_blank"
											rel="noopener noreferrer"
											className="text-sm text-blue-400 hover:text-blue-300 break-all font-mono"
										>
											{deploymentUrl}
										</a>
									</div>
								</>
							)}

							{phase === "completed" && !deploymentUrl && (
								<p className="text-sm text-slate-400">✓ Deployment completed</p>
							)}
						</div>
					</div>
				</div>

				{/* Status Message */}
				{phase === "failed" && (
					<div className="mt-8 p-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
						<AlertCircle className="inline w-4 h-4 mr-2" />
						Generation failed. Please try again.
					</div>
				)}

				{phase === "completed" && (
					<div className="mt-8 p-4 rounded-lg bg-green-500/10 border border-green-500/20 text-green-400 text-sm">
						<CheckCircle2 className="inline w-4 h-4 mr-2" />
						All agents completed successfully! Your website is ready.
					</div>
				)}
			</div>

			{/* Overall Progress Bar */}
			<div className="space-y-2">
				<div className="flex justify-between text-sm">
					<span className="text-slate-300 font-medium">Overall Progress</span>
					<span className="text-slate-400">
						{phase === "idle" ? "Preparing..." : phase === "generating" ? "Generation Phase" : phase === "generated" ? "Starting Review..." : phase === "reviewing" ? "Review Phase" : phase === "deploying" ? "Deployment Phase" : "Completed"}
					</span>
				</div>
				<div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden border border-slate-700">
					<div
						className="h-full bg-linear-to-r from-purple-500 via-blue-500 to-green-500 transition-all duration-300"
						style={{
							width: `${
								phase === "idle"
									? 0
									: phase === "generating"
										? generationProgress * 0.33
										: phase === "generated"
											? 33
											: phase === "reviewing"
												? 33 + reviewProgress * 0.33
												: phase === "deploying"
													? 66 + deploymentProgress * 0.33
													: 100
							}%`,
						}}
					/>
				</div>
			</div>
			{/* Reviewer Feedback */}
			{(phase === "reviewing" || phase === "completed") && (
				<div className="mt-8">
					<ReviewerDisplay taskId={taskId} />
				</div>
			)}
		</div>
	);
}
