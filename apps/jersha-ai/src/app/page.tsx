import { GeneratorForm } from "@/components/generator-form";
import { Code2, Sparkles } from "lucide-react";

export default function GeneratorPage() {
	return (
		<div className="min-h-screen bg-gradient-to-br from-background to-secondary">
			<div className="container mx-auto px-4 py-16">
				<div className="text-center mb-12">
					<div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent border border-border mb-6">
						<Sparkles className="w-4 h-4 text-primary" />
						<span className="text-sm font-medium text-muted-foreground">
							AI-Powered Website Generator
						</span>
					</div>

					<h1 className="text-4xl md:text-5xl font-bold mb-4 tracking-tight">
						Generate{" "}
						<span className="bg-gradient-to-r from-primary to-pink-400 bg-clip-text text-transparent">
							Complete Websites
						</span>
						<br />
						with AI
					</h1>

					<p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-8">
						Describe your website vision and let AI generate a complete,
						production-ready website. Iterate with feedback, preview, and deploy
						in minutes.
					</p>
				</div>

				<GeneratorForm />

				<div className="mt-16 grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
					<div className="space-y-2 text-center">
						<div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-3">
							<Code2 className="w-5 h-5 text-primary" />
						</div>
						<h3 className="font-semibold">Generate</h3>
						<p className="text-sm text-muted-foreground">
							AI creates a full website with modern components and styling
						</p>
					</div>

					<div className="space-y-2 text-center">
						<div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-3">
							<Sparkles className="w-5 h-5 text-primary" />
						</div>
						<h3 className="font-semibold">Refine</h3>
						<p className="text-sm text-muted-foreground">
							Provide feedback to iteratively improve your website
						</p>
					</div>

					<div className="space-y-2 text-center">
						<div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-3">
							<Code2 className="w-5 h-5 text-primary" />
						</div>
						<h3 className="font-semibold">Deploy</h3>
						<p className="text-sm text-muted-foreground">
							Deploy your website directly to Vercel with one click
						</p>
					</div>
				</div>
			</div>
		</div>
	);
}

