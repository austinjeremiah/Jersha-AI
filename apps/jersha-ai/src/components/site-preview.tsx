"use client";

import { useEffect, useState } from "react";
import { Download, Eye, Copy, Code, Check, Maximize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SitePreviewModal } from "@/components/site-preview-modal";

interface SitePreviewProps {
	site: any;
	onPreview: () => void;
}

export function SitePreview({ site, onPreview }: SitePreviewProps) {
	const [files, setFiles] = useState<string[]>([]);
	const [selectedFile, setSelectedFile] = useState<string>("");
	const [fileContent, setFileContent] = useState<string>("");
	const [showPreviewModal, setShowPreviewModal] = useState(false);
	const [viewMode, setViewMode] = useState<"preview" | "code">("preview");
	const [copied, setCopied] = useState(false);

	useEffect(() => {
		if (site?.files) {
			const fileNames = Object.keys(site.files);
			console.log('[SitePreview] Files available:', fileNames);
			console.log('[SitePreview] index.html content length:', site.files["index.html"]?.length || 0);
			console.log('[SitePreview] index.html preview:', site.files["index.html"]?.substring(0, 150) || 'NOT FOUND');
			
			setFiles(fileNames);
			// Default to index.html but don't show it in code view
			const htmlFile = fileNames.find(f => f === "index.html");
			if (htmlFile) {
				setSelectedFile(htmlFile);
				setFileContent(site.files[htmlFile]);
			} else if (fileNames.length > 0) {
				setSelectedFile(fileNames[0]);
				setFileContent(site.files[fileNames[0]]);
			}
		}
	}, [site]);

	const handleFileSelect = (filename: string) => {
		setSelectedFile(filename);
		setFileContent(site.files[filename]);
		setViewMode("code");
	};

	const handleCopy = async () => {
		try {
			await navigator.clipboard.writeText(fileContent);
			setCopied(true);
			setTimeout(() => setCopied(false), 2000);
		} catch (err) {
			console.error('Failed to copy:', err);
		}
	};

	const handleDownload = () => {
		if (!site?.files) {
			console.error("No files to download");
			return;
		}

		// Create a downloadable package with all files
		const projectName = "generated-site";
		
		// Create files array for downloading
		const fileContents: { name: string; content: string }[] = [];
		
		for (const [filename, content] of Object.entries(site.files)) {
			fileContents.push({
				name: filename,
				content: content as string,
			});
		}

		// Create a comprehensive HTML file that includes all content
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
            cursor: pointer;
            user-select: none;
        }
        .file-header:hover {
            background: #444;
        }
        .file-content {
            padding: 15px;
            white-space: pre-wrap;
            word-wrap: break-word;
            overflow-x: auto;
            font-size: 12px;
            max-height: 400px;
            overflow-y: auto;
        }
        .file-content.hidden {
            display: none;
        }
        h1 {
            color: #333;
        }
        .info {
            background: #f9f9f9;
            border: 1px solid #e0e0e0;
            padding: 15px;
            border-radius: 4px;
            margin-bottom: 20px;
        }
    </style>
</head>
<body>
    <h1>Project: ${projectName}</h1>
    <div class="info">
        <p><strong>Generated on:</strong> ${new Date().toISOString()}</p>
        <p><strong>Files included:</strong> ${fileContents.length}</p>
        <p><em>Click on any file header to expand/collapse its contents</em></p>
    </div>
    <hr>
`;

		let fullContent = htmlContent;
		
		for (const file of fileContents) {
			fullContent += `
    <div class="file-section">
        <div class="file-header" onclick="toggleContent(this)">${file.name}</div>
        <div class="file-content">${escapeHtml(file.content)}</div>
    </div>`;
		}

		fullContent += `
    <hr>
    <div class="info">
        <h3>How to use these files:</h3>
        <ol>
            <li>Copy each file content from the sections above</li>
            <li>Create files with the corresponding names (index.html, etc.)</li>
            <li>Open index.html in your web browser</li>
        </ol>
        <p><strong>Alternative:</strong> Use a code editor that supports editing multiple files.</p>
    </div>

    <script>
        function toggleContent(header) {
            const content = header.nextElementSibling;
            content.classList.toggle('hidden');
        }
    </script>
</body>
</html>`;

		// Create blob and download
		const blob = new Blob([fullContent], { type: "text/html;charset=utf-8" });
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

	return (
		<>
			<div className="space-y-4">
				<div className="flex items-center justify-between">
					<h3 className="text-lg font-semibold">Generated Website</h3>
					<div className="flex gap-2">
						<Button 
							variant={viewMode === "preview" ? "default" : "outline"}
							size="sm" 
							onClick={() => setViewMode("preview")}
						>
							<Eye className="w-4 h-4 mr-2" />
							Preview
						</Button>
						<Button 
							variant={viewMode === "code" ? "default" : "outline"}
							size="sm" 
							onClick={() => setViewMode("code")}
						>
							<Code className="w-4 h-4 mr-2" />
							View Code
						</Button>
						<Button 
							variant="outline"
							size="sm" 
							onClick={() => {
								console.log('[SitePreview] Opening modal with content:', site?.files?.["index.html"]?.substring(0, 100));
								setShowPreviewModal(true);
							}}
							title="Open in fullscreen"
						>
							<Maximize2 className="w-4 h-4" />
						</Button>
					</div>
				</div>

				{viewMode === "preview" ? (
					// Preview Mode - Show the website
					<div className="bg-white rounded-lg p-4 border border-border min-h-[600px]">
						<iframe
							srcDoc={site?.files?.["index.html"] || ""}
							className="w-full h-full border-0 rounded"
							title="Site Preview"
							sandbox="allow-same-origin"
							style={{ height: "600px" }}
						/>
					</div>
				) : (
					// Code Mode - Show file browser and code
					<>
						<div className="grid grid-cols-4 gap-2 mb-4 max-h-48 overflow-y-auto">
							{files.map((filename) => (
								<button
									key={filename}
									onClick={() => handleFileSelect(filename)}
									className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
										selectedFile === filename
											? "bg-primary text-primary-foreground"
											: "bg-secondary text-foreground hover:bg-secondary/80"
									}`}
								>
									{filename}
								</button>
							))}
						</div>

						{selectedFile && (
							<div className="space-y-2">
								<div className="flex items-center justify-between">
									<p className="text-sm font-mono text-muted-foreground">
										{selectedFile}
									</p>
									<Button
										variant="outline"
										size="sm"
										onClick={handleCopy}
										disabled={copied}
									>
										{copied ? (
											<>
												<Check className="w-4 h-4 mr-1" />
												Copied!
											</>
										) : (
											<>
												<Copy className="w-4 h-4 mr-1" />
												Copy
											</>
										)}
									</Button>
								</div>
								<div className="bg-secondary rounded-lg p-4 border border-border max-h-96 overflow-auto">
									<pre className="text-xs font-mono text-foreground whitespace-pre-wrap wrap-break-word">
										{fileContent}
									</pre>
								</div>
							</div>
						)}
					</>
				)}

			<Button 
				className="w-full" 
				variant="secondary"
				onClick={handleDownload}
				disabled={!site?.files}
			>
				<Download className="w-4 h-4 mr-2" />
				Download Project
			</Button>
			</div>

			<SitePreviewModal 
				isOpen={showPreviewModal}
				onClose={() => setShowPreviewModal(false)}
				htmlContent={site?.files?.["index.html"] || ""}
			/>
		</>
	);
}
