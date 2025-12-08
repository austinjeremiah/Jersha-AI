"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Loader2, ArrowLeft, Download, Zap, Copy } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AgentsInteractionDisplay } from "@/components/agents-interaction-display";
import { SitePreview } from "@/components/site-preview";
import { FeedbackForm } from "@/components/feedback-form";
import { DeploymentPanel } from "@/components/deployment-panel";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";

export default function SessionPage() {
	const params = useParams();
	const sessionId = params.sessionId as string;
	const [session, setSession] = useState<any>(null);
	const [sites, setSites] = useState<any[]>([]);
	const [currentSite, setCurrentSite] = useState<any>(null);
	const [loading, setLoading] = useState(true);
	const [taskId, setTaskId] = useState<string | null>(null);
	const [showPreview, setShowPreview] = useState(false);
	const [showDeploymentDialog, setShowDeploymentDialog] = useState(false);
	const [deploymentUrl, setDeploymentUrl] = useState<string | null>(null);
	const [deployedVersion, setDeployedVersion] = useState<number | null>(null);
	const [deploymentStatus, setDeploymentStatus] = useState<"idle" | "queued" | "deploying" | "success" | "error">("idle");
	const [lastDeployment, setLastDeployment] = useState<{ projectName: string; description: string } | null>(null);

	useEffect(() => {
		const fetchSession = async () => {
			try {
				console.log(`[SessionPage] Fetching session: ${sessionId}`);
				const response = await fetch(
					`/api/sessions/${sessionId}`,
				);
				if (!response.ok) {
					console.log(`[SessionPage] Session fetch failed with status ${response.status}`);
					throw new Error(`Failed to fetch session: ${response.status}`);
				}

				const data = await response.json();
				console.log(`[SessionPage] Session fetched successfully`);
				console.log("[SessionPage] Session data:", data);
				setSession(data.session);
				
				// Ensure sites is always an array and filter out any null/undefined
				const sitesArray = Array.isArray(data.sites) ? data.sites.filter(Boolean) : [];
				console.log("[SessionPage] Sites array:", sitesArray);
				setSites(sitesArray);
				
				if (sitesArray.length > 0) {
					setCurrentSite(sitesArray[sitesArray.length - 1]);
				}
				// Only set pending task if we don't have sites yet (first generation)
				if (data.pendingTaskId && sitesArray.length === 0) {
					console.log("[SessionPage] Setting pending taskId:", data.pendingTaskId);
					setTaskId(data.pendingTaskId);
				}
				setLoading(false);
			} catch (error) {
				console.error("Error fetching session:", error);
				setLoading(false);
			}
		};

		if (sessionId) {
			console.log(`[SessionPage] useEffect triggered with sessionId: ${sessionId}`);
			fetchSession();
		}
	}, [sessionId]);

	const handleRefinementStart = (newTaskId: string) => {
		setTaskId(newTaskId);
	};

	const generateNewVersion = async () => {
		if (taskId) {
			console.log("[SessionPage] Generation already in progress, skipping");
			return;
		}

		try {
			console.log("[SessionPage] Generating new version for session:", sessionId);
			
			// Create a new generation task with the same prompt
			const response = await fetch("/api/tasks", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					sessionId,
					type: "generate",
					input: {
						prompt: session?.prompt || "Create a modern website",
					},
				}),
				signal: AbortSignal.timeout(10000),
			});

			if (!response.ok) {
				console.error("[SessionPage] Failed to create task:", response.status);
				throw new Error("Failed to create generation task");
			}

			const data = await response.json();
			console.log("[SessionPage] New task created:", data.taskId);
			setTaskId(data.taskId);
		} catch (error) {
			const errorMessage = error instanceof Error ? error.message : "Unknown error";
			console.error("[SessionPage] Error generating new version:", errorMessage);
		}
	};

	const handleGenerationComplete = (output: any) => {
		console.log("[SessionPage] Generation complete:", { output, session });
		console.log("[SessionPage] Output structure:", JSON.stringify(output, null, 2));
		
		// Extract deployment URL from multiple possible locations
		const deploymentUrl = output?.deploymentUrl || output?.url || null;
		console.log("[SessionPage] Extracted deployment URL:", deploymentUrl);
		
		if (output?.files) {
			const newSite = {
				id: Math.random().toString(36).substring(2),
				version: ((session?.currentVersion || sites.length) || 0) + 1,
				name: session?.name || "Generated Site",
				description: session?.prompt || "",
				files: output.files,
				deploymentUrl: deploymentUrl,
				createdAt: new Date(),
			};
			console.log("[SessionPage] Creating new site with deploymentUrl:", newSite.deploymentUrl);
			
			// Check if this site already exists to prevent duplicates
			const siteExists = sites.some(s => s.version === newSite.version);
			if (siteExists) {
				console.log("[SessionPage] Site version already exists, skipping duplicate");
				setTaskId(null);
				return;
			}
			
			setSites((prev) => [...prev, newSite]);
			setCurrentSite(newSite);
			setTaskId(null); // Clear task to show site preview
			
			// Clear pending task in session
			if (session) {
				const updatedSession = { ...session, pendingTaskId: undefined };
				setSession(updatedSession);
			}
		}
	};

	const handleDeploymentSuccess = (url: string, projectName: string, description: string) => {
		setDeploymentUrl(url);
		setDeployedVersion(currentSite?.version || null);
		setDeploymentStatus("success");
		setShowDeploymentDialog(false);
		// Clear lastDeployment after successful deployment so form resets
		setLastDeployment(null);
	};

	const handleDownload = () => {
		if (!currentSite?.files) {
			console.error("No files to download");
			return;
		}

		// Create a zip file with all the site files
		const projectName = session?.name || "generated-site";
		
		// Create files array for downloading
		const fileContents: { name: string; content: string }[] = [];
		
		for (const [filename, content] of Object.entries(currentSite.files)) {
			fileContents.push({
				name: filename,
				content: content as string,
			});
		}

		// Create a text file listing (fallback for browsers without JSZip)
		// For now, we'll create a simple HTML file that includes all content
		const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${projectName} - Project Files</title>
    <style>
        body {
            font-family: monospace;
            background: #f5f5f5;
            padding: 20px;
            line-height: 1.5;
        }
        .file-section {
            background: white;
            border: 1px solid #ddd;
            margin-bottom: 20px;
            border-radius: 4px;
            overflow: hidden;
        }
        .file-header {
            background: #333;
            color: white;
            padding: 10px 15px;
            font-weight: bold;
        }
        .file-content {
            padding: 15px;
            white-space: pre-wrap;
            word-wrap: break-word;
            overflow-x: auto;
        }
        h1 {
            color: #333;
        }
    </style>
</head>
<body>
    <h1>Project: ${projectName}</h1>
    <p>Generated on: ${new Date().toISOString()}</p>
    <hr>
`;

		let fullContent = htmlContent;
		
		for (const file of fileContents) {
			fullContent += `\n    <div class="file-section">
        <div class="file-header">${file.name}</div>
        <div class="file-content">${escapeHtml(file.content)}</div>
    </div>\n`;
		}

		fullContent += `
    <hr>
    <p>To use these files:</p>
    <ol>
        <li>Save each file with its corresponding name</li>
        <li>Open index.html in your browser</li>
    </ol>
</body>
</html>`;

		// Create blob and download
		const blob = new Blob([fullContent], { type: "text/html" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `${projectName}-files.html`;
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
		URL.revokeObjectURL(url);
	};

	const escapeHtml = (text: string) => {
		const map: { [key: string]: string } = {
			"&": "&amp;",
			"<": "&lt;",
			">": "&gt;",
			'"': "&quot;",
			"'": "&#039;",
		};
		return text.replace(/[&<>"']/g, (m) => map[m]);
	};

	if (loading) {
		return (
			<div className="min-h-screen flex items-center justify-center">
				<Loader2 className="w-8 h-8 animate-spin text-primary" />
			</div>
		);
	}

	return (
		<div className="min-h-screen bg-background">
			<div className="container mx-auto px-4 py-8">
				<Link href="/generator" className="inline-flex items-center gap-2 text-primary hover:underline mb-6">
					<ArrowLeft className="w-4 h-4" />
					Back to Generator
				</Link>

				<div className="grid md:grid-cols-3 gap-8">
					{/* Main content */}
					<div className="md:col-span-2 space-y-8">
						<div>
							<h1 className="text-3xl font-bold mb-2">
								{session?.name}
							</h1>
							<p className="text-muted-foreground">
								{session?.prompt}
							</p>
						</div>

						{taskId ? (
							<AgentsInteractionDisplay
								taskId={taskId}
								sessionId={sessionId}
								onComplete={handleGenerationComplete}
							/>
						) : currentSite?.deploymentUrl ? (
							<div className="space-y-4">
								<div className="flex items-center justify-between mb-4">
									<div>
										<h3 className="text-lg font-semibold">Live Website</h3>
										<p className="text-sm text-muted-foreground mt-1">
											Version {currentSite.version || 1} • Deployed at: {currentSite.deploymentUrl}
										</p>
										<p className="text-sm text-muted-foreground mt-1">Click "Open Live Site" to view the page.</p>
									</div>
									<div className="flex gap-2 flex-wrap">
										<Button
											onClick={() => window.open(currentSite.deploymentUrl, "_blank")}
											className="text-sm"
										>
											<Zap className="w-4 h-4 mr-2" />
											Open Live Site
										</Button>
										<Button
											onClick={() => {
												navigator.clipboard.writeText(currentSite.deploymentUrl);
												alert("Link copied to clipboard!");
											}}
											variant="outline"
											className="text-sm"
										>
											<Copy className="w-4 h-4 mr-2" />
											Copy Link
										</Button>
										<Button
											onClick={generateNewVersion}
											disabled={!!taskId}
											className="text-sm"
										>
											<Zap className="w-4 h-4 mr-2" />
											Generate Version
										</Button>
									</div>
								</div>
								<div className="bg-white rounded-lg border border-border p-4">
									<p className="text-sm text-muted-foreground">Use the buttons above to view the live site.</p>
								</div>
							</div>
						) : currentSite ? (
							<div className="space-y-4">
								<div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-4">
									<p className="text-sm text-yellow-800">
										⚠️ Deployment URL not available yet. Deploy or open the live site once available.
									</p>
								</div>
								<div className="flex gap-2 flex-wrap">
									<Button
										onClick={generateNewVersion}
										disabled={!!taskId}
										className="text-sm"
									>
										<Zap className="w-4 h-4 mr-2" />
										Generate Version
									</Button>
									<Button
										variant="outline"
										disabled
										className="text-sm"
									>
										Open Live Site
									</Button>
								</div>
								<div className="bg-white rounded-lg border border-border p-4">
									<p className="text-sm text-muted-foreground">
										Use the buttons above to deploy and open the live site. You can also refine the website below.
									</p>
								</div>
							</div>
						) : (
							<div className="text-center py-12 border-2 border-dashed border-border rounded-lg">
								<p className="text-muted-foreground mb-4">
									No sites generated yet. Go back and create a new generation.
								</p>
							</div>
						)}

						{currentSite && (
							<div className="bg-white rounded-lg border border-border p-4">
								<h3 className="text-lg font-semibold mb-2">Refine Website</h3>
								<p className="text-sm text-muted-foreground mb-4">Update the prompt to generate an improved version.</p>
								<FeedbackForm
									sessionId={sessionId}
									currentSite={currentSite}
									onRefineStart={handleRefinementStart}
								/>
							</div>
						)}
					</div>

					{/* Sidebar */}
					<div className="space-y-6">
						{/* Versions */}
						<div>
							<h3 className="font-semibold mb-3">Versions</h3>
							<div className="space-y-2">
								{sites?.filter(Boolean).map((site, idx) => {
									if (!site) return null;
									return (
										<button
											key={site.id || `site-${idx}`}
											onClick={() => setCurrentSite(site)}
											className={`w-full text-left px-3 py-2 rounded-lg transition-colors ${
												currentSite === site || (currentSite && site && currentSite.id === site.id)
													? "bg-primary text-primary-foreground"
													: "bg-secondary hover:bg-secondary/80"
											}`}
										>
											<p className="text-sm font-medium">
												v{site.version || idx + 1}
											</p>
											<p className="text-xs text-muted-foreground">
												{site.createdAt
													? new Date(site.createdAt).toLocaleString()
													: 'No date'}
											</p>
										</button>
									);
								})}
							</div>
						</div>

						{/* Actions */}
						<div className="border-t pt-6 space-y-2">
							{deploymentUrl && deployedVersion === currentSite?.version && deploymentStatus !== "deploying" ? (
								<>
									<Button 
										className="w-full" 
										variant="default"
										onClick={() => window.open(deploymentUrl, '_blank')}
									>
										<Zap className="w-4 h-4 mr-2" />
										View Live Site
									</Button>
									{currentSite?.version > (deployedVersion || 0) && (
										<Button 
											className="w-full" 
											variant="outline"
											onClick={() => setShowDeploymentDialog(true)}
											disabled={!currentSite}
										>
											<Zap className="w-4 h-4 mr-2" />
											Deploy New Version
										</Button>
									)}
								</>
							) : deploymentStatus === ("deploying" as const) ? (
								<Button 
									className="w-full" 
									variant="default"
									disabled
								>
									<Loader2 className="w-4 h-4 mr-2 animate-spin" />
									Deploying...
								</Button>
							) : (
								<Button 
									className="w-full" 
									variant="default"
									onClick={() => setShowDeploymentDialog(true)}
									disabled={!currentSite || (deploymentStatus as any) === "deploying"}
								>
									<Zap className="w-4 h-4 mr-2" />
									Deploy to Vercel
								</Button>
							)}
							<Button 
								className="w-full" 
								variant="outline"
								onClick={handleDownload}
								disabled={!currentSite?.files}
							>
								<Download className="w-4 h-4 mr-2" />
								Download
							</Button>
						</div>
					</div>
				</div>
			</div>

			{/* Deployment Dialog */}
			<Dialog open={showDeploymentDialog} onOpenChange={setShowDeploymentDialog}>
				<DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
					<DialogHeader>
						<DialogTitle>Deploy to Vercel</DialogTitle>
					</DialogHeader>
					<DeploymentPanel
						sessionId={sessionId}
						currentSite={currentSite}
						lastDeployment={lastDeployment}
						onDeploySuccess={(url, projectName, description) => {
							console.log("Deployment successful:", url);
							handleDeploymentSuccess(url, projectName, description);
						}}
						onDeploymentStatusChange={(status) => {
							console.log("Deployment status changed:", status);
							setDeploymentStatus(status);
						}}
					/>
				</DialogContent>
			</Dialog>
		</div>
	);
}
