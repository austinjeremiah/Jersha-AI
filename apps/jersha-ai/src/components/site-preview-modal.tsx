"use client";

import { X, Maximize2, Minimize2 } from "lucide-react";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";

interface SitePreviewModalProps {
	isOpen: boolean;
	onClose: () => void;
	htmlContent: string;
}

export function SitePreviewModal({ isOpen, onClose, htmlContent }: SitePreviewModalProps) {
	const [isFullscreen, setIsFullscreen] = useState(true);
	const [iframeKey, setIframeKey] = useState(0);
	const [dataUrl, setDataUrl] = useState<string>("");

	// Create a data URL from HTML content
	useEffect(() => {
		if (htmlContent) {
			// Ensure content is valid HTML
			let validContent = htmlContent;
			if (!validContent.includes("<!DOCTYPE") && !validContent.includes("<html")) {
				validContent = `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head><body>${validContent}</body></html>`;
			}
			
			console.log('[SitePreviewModal] Creating data URL, content length:', htmlContent.length);
			const url = `data:text/html;charset=utf-8,${encodeURIComponent(validContent)}`;
			setDataUrl(url);
			setIframeKey(prev => prev + 1);
		}
	}, [htmlContent]);

	if (!isOpen) return null;

	console.log('[SitePreviewModal] Rendering with content length:', htmlContent?.length || 0, 'dataUrl:', !!dataUrl);

	return (
		<div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-2">
			<div className={`bg-background border border-border rounded-lg shadow-2xl flex flex-col ${
				isFullscreen 
					? "fixed inset-0 w-screen h-screen" 
					: "relative max-w-6xl w-full max-h-[90vh]"
			}`}>
				{/* Header */}
				<div className="flex items-center justify-between p-4 border-b border-border bg-slate-50 dark:bg-slate-900 shrink-0">
					<h2 className="text-lg font-semibold">Live Preview</h2>
					<div className="flex items-center gap-2">
						<Button
							variant="ghost"
							size="sm"
							onClick={() => setIsFullscreen(!isFullscreen)}
							title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
						>
							{isFullscreen ? (
								<Minimize2 className="w-4 h-4" />
							) : (
								<Maximize2 className="w-4 h-4" />
							)}
						</Button>
						<Button
							variant="ghost"
							size="sm"
							onClick={onClose}
						>
							<X className="w-4 h-4" />
						</Button>
					</div>
				</div>

				{/* Preview Content */}
				<div className="flex-1 overflow-hidden bg-white w-full">
					{htmlContent && dataUrl ? (
						<iframe
							key={iframeKey}
							src={dataUrl}
							className="w-full h-full border-0"
							title="Site Preview"
							sandbox="allow-scripts allow-same-origin allow-forms allow-modals"
						/>
					) : htmlContent ? (
						<iframe
							key={iframeKey}
							srcDoc={htmlContent}
							className="w-full h-full border-0"
							title="Site Preview"
							sandbox="allow-scripts allow-same-origin allow-forms allow-modals"
						/>
					) : (
						<div className="flex items-center justify-center h-full text-gray-500 text-center">
							<p>No preview content available</p>
						</div>
					)}
				</div>
			</div>
		</div>
	);
}
