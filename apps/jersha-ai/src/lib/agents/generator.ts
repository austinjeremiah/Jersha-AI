/**
 * Generator Agent
 * Responsible for generating React apps based on user prompts using Groq API
 */

import { AgentBuilder } from "@iqai/adk";
import { env } from "../../../env";
import * as z from "zod";
import type { GeneratorAgentInput, GeneratorAgentOutput } from "@/lib/types";

/**
 * Generate React app using Groq API with optimized token usage
 */
export async function generateWebsiteWithGroq(prompt: string): Promise<string> {
	try {
		const groqApiKey = env.GROQ_API_KEY;
		if (!groqApiKey) {
			console.error('[Generator] GROQ_API_KEY not configured in environment');
			throw new Error('GROQ_API_KEY is required but not configured');
		}

		console.log('[Generator] Using Groq model:', env.LLM_MODEL);

		// Use direct Groq API call for minimal overhead
		const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
			method: 'POST',
			headers: {
				'Authorization': `Bearer ${groqApiKey}`,
				'Content-Type': 'application/json',
			},
			body: JSON.stringify({
				model: env.LLM_MODEL,
				messages: [
					{
						role: 'system',
						content: `You are an expert React developer. Your ONLY job is to generate a complete, self-contained React web application saved as a single HTML file.

CRITICAL RULES:
1. ALWAYS start response with: <!DOCTYPE html>
2. ALWAYS end response with: </html>
3. Return ONLY the HTML file, nothing else - no explanations, no comments before/after
4. Do not wrap in code blocks (no \`\`\`html or \`\`\` markers)
5. Include React 18 and ReactDOM from CDN via script tags
6. Include Babel standalone for JSX compilation
7. Create a root div with id="root"
8. Write all React code in a <script type="text/babel"> tag
9. Create MULTIPLE React components - do NOT put everything in a single App component
10. Use React hooks with PROPER PREFIX: React.useState, React.useEffect, etc. (NEVER use useState or useEffect without React. prefix)
11. Use inline CSS in <style> tags for all styling
12. Make the app responsive and visually appealing
13. Ensure all functionality works in a browser without external dependencies

IMPORTANT - REACT HOOKS:
When using React hooks in the UMD build, you MUST use the React prefix:
- React.useState() NOT useState()
- React.useEffect() NOT useEffect()
- React.useRef() NOT useRef()
- React.useMemo() NOT useMemo()
- React.useCallback() NOT useCallback()

IMPORTANT - CSS CLASS NAMES:
- NEVER reuse grid/flex container class names on child elements
- Grid containers (like .product-grid) should ONLY be on parent elements
- Child components should have their own unique class names (like .product-card, .item, etc.)
- Example: Parent has className="product-grid", children have className="product-card"

IMPORTANT - LAYOUT & SPACING:
- AVOID using height: 100vh on hero sections (use max 60vh or fixed pixel heights)
- Ensure all important content is visible without excessive scrolling
- Use reasonable padding and margins (20px-80px, not excessive amounts)
- Make sure the page flows naturally from top to bottom

CRITICAL - RESPONSIVE DESIGN (MOBILE-FIRST):
- Use ONLY responsive units: %, vw, rem, em (NEVER fixed px widths for layouts)
- Container max-width: 1200px with width: 90% or 95%
- Add @media queries for: 480px, 768px, 1024px breakpoints
- Mobile (< 768px): 1 column layout, font-size: 14-16px, padding: 15-20px
- Tablet (768px-1024px): 2 column grid, font-size: 16px, padding: 20-30px  
- Desktop (> 1024px): 3-4 column grid, font-size: 16-18px, padding: 30-60px
- Grid/Flex must have gap: 15-20px and wrap properly
- Images: max-width: 100%, height: auto
- Buttons: min-height: 44px for touch targets
- Text should NEVER overflow containers (use word-wrap: break-word)

PROFESSIONAL UI REQUIREMENTS:
- Use modern color palette: 3-4 main colors with shades (not random bright colors)
- Consistent spacing scale: 8px, 16px, 24px, 32px, 48px, 64px
- Typography: 1.5-1.6 line-height, clear hierarchy (h1: 2-2.5rem, h2: 1.75rem, p: 1rem)
- Shadows: subtle box-shadow for depth (0 2px 8px rgba(0,0,0,0.1))
- Border-radius: 4px-12px for modern feel
- Hover states: transform: scale(1.05) or opacity: 0.8
- Loading states and transitions: transition: all 0.3s ease
- Proper contrast ratios (WCAG AA minimum): dark text on light bg, light text on dark bg

COMPONENT STRUCTURE REQUIREMENT:
- Create separate functional components for different UI sections
- Example: Header, Hero, ProductCard, Footer, Navigation, etc.
- Each component should be a separate function
- Compose components inside the main App component

REQUIRED STRUCTURE:
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>APP_TITLE</title>
    <script crossorigin src="https://unpkg.com/react@18/umd/react.development.js"></script>
    <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
    <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
    <style>/* Your CSS here */</style>
</head>
<body>
    <div id="root"></div>
    <script type="text/babel">
        // Component 1: Example Header
        function Header() { 
            const [count, setCount] = React.useState(0); // CORRECT: React.useState
            return <header onClick={() => setCount(count + 1)}>Clicks: {count}</header>; 
        }
        
        // Component 2: Example ProductCard
        function ProductCard({ title, price }) {
            const [inCart, setInCart] = React.useState(false); // CORRECT: React.useState
            return (
                <div className="product-card" onClick={() => setInCart(!inCart)}>
                    <h3>{title}</h3>
                    <p>{price}</p>
                    <button>{inCart ? 'In Cart ✓' : 'Add to Cart'}</button>
                </div>
            );
        }
        
        // Main App component that composes other components
        function App() { 
            return (
                <div>
                    <Header />
                    <div className="product-grid">
                        <ProductCard title="Item 1" price="$10" />
                        <ProductCard title="Item 2" price="$15" />
                    </div>
                </div>
            ); 
        }
        
        const root = ReactDOM.createRoot(document.getElementById('root'));
        root.render(<App />);
    </script>
</body>
</html>`,
					},
					{
						role: 'user',
						content: `Generate a complete React web application for: "${prompt}"

Create MULTIPLE React components (at least 3-5 separate component functions) with state management using hooks. Make it professional, modern, and fully functional. The entire app must work in a single HTML file with no external dependencies beyond React, ReactDOM, and Babel.`,
					},
				],
				temperature: 0.7,
				max_completion_tokens: 3500,
				top_p: 1,
				stream: false,
			}),
		});

		if (!response.ok) {
			const error = await response.text();
			console.error('[Generator] Groq API error:', error);
			throw new Error(`Groq API request failed: ${error}`);
		}

		const data = await response.json() as any;
		let htmlContent = data.choices?.[0]?.message?.content || '';

		if (!htmlContent) {
			throw new Error('No content received from Groq API');
		}

		console.log('[Generator] Raw Groq response length:', htmlContent.length);
		console.log('[Generator] First 200 chars:', htmlContent.substring(0, 200));

		// Clean up response if wrapped in code blocks
		if (htmlContent.includes('```html')) {
			const match = htmlContent.match(/```html\n?([\s\S]*?)\n?```/);
			if (match) {
				htmlContent = match[1];
				console.log('[Generator] Extracted from ```html block, new length:', htmlContent.length);
			}
		} else if (htmlContent.includes('```')) {
			const match = htmlContent.match(/```\n?([\s\S]*?)\n?```/);
			if (match) {
				htmlContent = match[1];
				console.log('[Generator] Extracted from ``` block, new length:', htmlContent.length);
			}
		}

		// Trim and check for valid HTML
		htmlContent = htmlContent.trim();
		const startsWithDoctype = htmlContent.startsWith('<!DOCTYPE html>') || htmlContent.startsWith('<!doctype html>');
		const endsWithHtml = htmlContent.includes('</html>');
		const hasReactContent = htmlContent.includes('React') || htmlContent.includes('ReactDOM') || htmlContent.includes('text/babel');

		console.log('[Generator] Validation - starts with DOCTYPE:', startsWithDoctype, 'ends with html:', endsWithHtml, 'has React:', hasReactContent);

		// Validate HTML - must have proper structure
		if (startsWithDoctype && endsWithHtml && htmlContent.length > 2000) {
			console.log('[Generator] ✅ Successfully generated React app with Groq');
			console.log('[Generator] Generated length:', htmlContent.length);
			return htmlContent;
		}

		console.error('[Generator] ❌ Invalid HTML response from Groq');
		console.error('[Generator] Response length:', htmlContent.length, 'DOCTYPE check:', startsWithDoctype, 'HTML end check:', endsWithHtml);
		console.error('[Generator] Response preview:', htmlContent.substring(0, 300));
		throw new Error('Generated HTML does not meet requirements');
	} catch (error) {
		console.error('[Generator] Error calling Groq API:', error);
		throw error;
	}
}

/**
 * Generate React app based on the user's prompt (fallback template with components)
 */
export function generateWebsiteHTML(prompt: string): string {
	// Extract keywords from prompt to determine content
	const lowerPrompt = prompt.toLowerCase();
	
	let title = "Generated Website";
	let components = "";
	let styles = "";
	let appJSX = "";
	
	// Detect type and generate appropriate React components
	if (lowerPrompt.includes("ecommerce") || lowerPrompt.includes("shop") || lowerPrompt.includes("store")) {
		title = "E-Commerce Store";
		components = `
		function Hero() {
			return (
				<section className="hero">
					<h1>Welcome to Our Store</h1>
					<p>Premium Products Available Now</p>
				</section>
			);
		}

		function ProductCard({ image, name, price, id }) {
			const [inCart, setInCart] = React.useState(false);
			
			return (
				<div className="product-card">
					<img src={image} alt={name} />
					<h3>{name}</h3>
					<p>\${price}</p>
					<button onClick={() => setInCart(!inCart)}>
						{inCart ? '✓ In Cart' : 'Add to Cart'}
					</button>
				</div>
			);
		}

		function ProductGrid() {
			const products = [
				{ id: 1, name: 'Premium Headphones', price: 29.99, image: 'https://picsum.photos/300/300?random=1' },
				{ id: 2, name: 'Classic Watch', price: 39.99, image: 'https://picsum.photos/300/300?random=2' },
				{ id: 3, name: 'Stylish Sunglasses', price: 49.99, image: 'https://picsum.photos/300/300?random=3' }
			];

			return (
				<section className="products">
					{products.map(product => (
						<ProductCard key={product.id} {...product} />
					))}
				</section>
			);
		}
		`;
		appJSX = `
			<Hero />
			<ProductGrid />
		`;
		styles = `
		.hero { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 60px 20px; text-align: center; }
		.hero h1 { font-size: 48px; margin: 0; }
		.products { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px; padding: 40px; }
		.product-card { border: 1px solid #ddd; border-radius: 8px; padding: 20px; text-align: center; box-shadow: 0 2px 8px rgba(0,0,0,0.1); transition: transform 0.3s; }
		.product-card:hover { transform: translateY(-5px); }
		.product-card img { width: 100%; height: 200px; object-fit: cover; border-radius: 4px; }
		.product-card button { background: #667eea; color: white; border: none; padding: 10px 20px; border-radius: 4px; cursor: pointer; transition: all 0.3s; }
		.product-card button:hover { background: #764ba2; }
		`;
	} else if (lowerPrompt.includes("portfolio") || lowerPrompt.includes("showcase")) {
		title = "Portfolio";
		components = `
		function Hero() {
			return (
				<section className="hero">
					<div className="profile-container">
						<img src="https://api.dicebear.com/7.x/avataaars/svg?seed=John" alt="Profile" className="profile-photo" />
					</div>
					<h1>John Doe</h1>
					<p>Full Stack Developer & Designer</p>
				</section>
			);
		}

		function ProjectCard({ image, title, description, link }) {
			const [isHovered, setIsHovered] = React.useState(false);
			
			return (
				<div 
					className="project" 
					onMouseEnter={() => setIsHovered(true)}
					onMouseLeave={() => setIsHovered(false)}
				>
					<img src={image} alt={title} className="project-image" />
					<div>
						<h3>{title}</h3>
						<p>{description}</p>
						<a href={link} style={{ color: isHovered ? '#764ba2' : '#667eea' }}>View Project →</a>
					</div>
				</div>
			);
		}

		function ProjectsSection() {
			const projects = [
				{ title: 'Project Alpha', description: 'A modern web application built with React and Node.js', image: 'https://picsum.photos/300/200?random=10', link: '#' },
				{ title: 'Project Beta', description: 'Mobile-first e-commerce platform with real-time payments', image: 'https://picsum.photos/300/200?random=11', link: '#' },
				{ title: 'Project Gamma', description: 'AI-powered analytics dashboard for business intelligence', image: 'https://picsum.photos/300/200?random=12', link: '#' }
			];

			return (
				<section className="projects">
					<h2>Featured Projects</h2>
					{projects.map((project, idx) => (
						<ProjectCard key={idx} {...project} />
					))}
				</section>
			);
		}

		function Contact() {
			return (
				<section className="contact">
					<h2>Let's Work Together</h2>
					<a href="mailto:hello@example.com" className="btn">Get In Touch</a>
				</section>
			);
		}
		`;
		appJSX = `
			<Hero />
			<ProjectsSection />
			<Contact />
		`;
		styles = `
		.hero { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 80px 20px; text-align: center; }
		.hero h1 { font-size: 56px; margin: 0; }
		.profile-container { margin-bottom: 20px; }
		.profile-photo { width: 150px; height: 150px; border-radius: 50%; border: 4px solid white; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3); }
		.projects { padding: 60px 20px; max-width: 900px; margin: 0 auto; }
		.project { margin: 30px 0; padding: 20px; border-left: 4px solid #667eea; display: flex; gap: 20px; align-items: center; transition: all 0.3s; }
		.project:hover { transform: translateX(10px); }
		.project-image { width: 200px; height: 150px; object-fit: cover; border-radius: 8px; flex-shrink: 0; }
		.project h3 { margin-top: 0; }
		.project a { text-decoration: none; font-weight: bold; transition: color 0.3s; }
		.contact { text-align: center; padding: 60px 20px; background: #f5f5f5; }
		.btn { display: inline-block; background: #667eea; color: white; padding: 12px 30px; border-radius: 4px; text-decoration: none; margin-top: 20px; transition: all 0.3s; }
		.btn:hover { background: #764ba2; transform: scale(1.05); }
		`;
	} else if (lowerPrompt.includes("blog")) {
		title = "Blog";
		components = `
		function Header() {
			return (
				<header className="blog-header">
					<h1>My Blog</h1>
					<p>Thoughts on web development and design</p>
				</header>
			);
		}

		function BlogPost({ image, title, date, excerpt }) {
			const [expanded, setExpanded] = React.useState(false);
			
			return (
				<article className="post">
					<img src={image} alt={title} className="post-image" />
					<h2>{title}</h2>
					<p className="date">{date}</p>
					<p>{excerpt}</p>
					<a href="#" onClick={(e) => { e.preventDefault(); setExpanded(!expanded); }}>
						{expanded ? 'Read less ←' : 'Read more →'}
					</a>
				</article>
			);
		}

		function PostsSection() {
			const posts = [
				{ title: 'Getting Started with React', date: 'December 4, 2025', excerpt: 'Learn the fundamentals of React and start building amazing user interfaces...', image: 'https://picsum.photos/500/300?random=20' },
				{ title: 'Web Design Best Practices', date: 'December 1, 2025', excerpt: 'Discover key principles that make websites user-friendly and beautiful...', image: 'https://picsum.photos/500/300?random=21' },
				{ title: 'Performance Optimization Tips', date: 'November 28, 2025', excerpt: 'Strategies to make your website load faster and perform better...', image: 'https://picsum.photos/500/300?random=22' }
			];

			return (
				<section className="posts">
					{posts.map((post, idx) => (
						<BlogPost key={idx} {...post} />
					))}
				</section>
			);
		}
		`;
		appJSX = `
			<Header />
			<PostsSection />
		`;
		styles = `
		.blog-header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 60px 20px; text-align: center; }
		.blog-header h1 { font-size: 48px; margin: 0; }
		.posts { max-width: 900px; margin: 0 auto; padding: 40px 20px; }
		.post { margin: 40px 0; padding-bottom: 30px; border-bottom: 1px solid #eee; transition: all 0.3s; }
		.post:hover { transform: translateY(-5px); }
		.post:last-child { border-bottom: none; }
		.post-image { width: 100%; height: 250px; object-fit: cover; border-radius: 8px; margin-bottom: 20px; }
		.post h2 { margin-top: 0; }
		.post .date { color: #999; font-size: 14px; }
		.post a { color: #667eea; text-decoration: none; font-weight: bold; transition: color 0.3s; }
		.post a:hover { color: #764ba2; }
		`;
	} else {
		// Default/generic website with components
		title = "Welcome";
		components = `
		function Hero() {
			return (
				<section className="hero">
					<h1>Welcome</h1>
					<p>${prompt}</p>
				</section>
			);
		}

		function FeatureCard({ icon, title, description }) {
			const [isActive, setIsActive] = React.useState(false);
			
			return (
				<div 
					className={\`feature-item \${isActive ? 'active' : ''}\`}
					onClick={() => setIsActive(!isActive)}
				>
					<img src={icon} alt={title} className="feature-img" />
					<h3>{title}</h3>
					<p>{description}</p>
				</div>
			);
		}

		function FeaturesSection() {
			const features = [
				{ icon: 'https://api.dicebear.com/7.x/icons/svg?seed=modern', title: 'Modern Design', description: 'Beautiful and contemporary design' },
				{ icon: 'https://api.dicebear.com/7.x/icons/svg?seed=responsive', title: 'Responsive Layout', description: 'Works perfectly on all devices' },
				{ icon: 'https://api.dicebear.com/7.x/icons/svg?seed=customize', title: 'Easy to Customize', description: 'Adjust colors, fonts, and layout' }
			];

			return (
				<section className="features">
					<h2>Features</h2>
					<div className="feature-list">
						{features.map((feature, idx) => (
							<FeatureCard key={idx} {...feature} />
						))}
					</div>
				</section>
			);
		}
		`;
		appJSX = `
			<Hero />
			<FeaturesSection />
		`;
		styles = `
		.hero { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 80px 20px; text-align: center; }
		.hero h1 { font-size: 48px; margin: 0; }
		.features { padding: 60px 20px; max-width: 1000px; margin: 0 auto; }
		.feature-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-top: 30px; }
		.feature-item { padding: 20px; background: #f5f5f5; border-radius: 8px; text-align: center; cursor: pointer; transition: all 0.3s; }
		.feature-item:hover, .feature-item.active { background: #667eea; color: white; transform: scale(1.05); }
		.feature-img { width: 64px; height: 64px; margin: 0 auto 15px; }
		.feature-item h3 { margin-top: 0; }
		`;
	}
	
	return `<!DOCTYPE html>
<html lang="en">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<title>${title}</title>
	<script crossorigin src="https://unpkg.com/react@18/umd/react.development.js"></script>
	<script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
	<script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
	<style>
		* { margin: 0; padding: 0; box-sizing: border-box; }
		body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif; line-height: 1.6; color: #333; }
		${styles}
	</style>
</head>
<body>
	<div id="root"></div>
	<script type="text/babel">
		${components}

		function App() {
			return (
				<div className="app">
					${appJSX}
				</div>
			);
		}

		const root = ReactDOM.createRoot(document.getElementById('root'));
		root.render(<App />);
	</script>
</body>
</html>`;
}

/**
 * Generate improved HTML based on review
 */
export function improveWebsiteHTML(htmlContent: string): string {
	// Make improvements to the existing HTML
	let improved = htmlContent;
	
	const improvements = [];
	
	// Add meta tags if missing
	if (!improved.includes('viewport')) {
		improved = improved.replace(
			'<meta charset',
			'<meta name="viewport" content="width=device-width, initial-scale=1.0">\n\t<meta charset'
		);
		improvements.push("Added responsive viewport meta tag");
	}
	
	// Add accessibility improvements
	if (!improved.includes('role=') && !improved.includes('aria-')) {
		improved = improved.replace(
			/<button/g,
			'<button role="button" aria-label="action"'
		);
		improvements.push("Added ARIA labels for better accessibility");
	}
	
	// Enhance button hover states if not present
	if (!improved.includes('hover:')) {
		improved = improved.replace(
			/.product-card button:hover/,
			'.product-card button { transition: all 0.3s ease; }\n\t\t.product-card button:hover'
		);
		improvements.push("Added smooth transitions to interactive elements");
	}
	
	// Add dark mode support if not present
	if (!improved.includes('@media (prefers-color-scheme')) {
		const darkModeStyles = `\n\t\t@media (prefers-color-scheme: dark) {
\t\t\tbody { background: #1a1a1a; color: #f0f0f0; }
\t\t\t.hero, .blog-header, .pricing { filter: brightness(0.9); }
\t\t}`;
		improved = improved.replace('</style>', darkModeStyles + '\n\t</style>');
		improvements.push("Added dark mode support");
	}
	
	// Add focus states for keyboard navigation
	if (!improved.includes(':focus')) {
		const focusStyles = `\n\t\tbutton:focus, a:focus { outline: 2px solid #667eea; outline-offset: 2px; }`;
		improved = improved.replace('</style>', focusStyles + '\n\t</style>');
		improvements.push("Added keyboard navigation focus states");
	}
	
	return improved;
}

export const generatorSchema = z.object({
	name: z.string().describe("Website project name"),
	description: z.string().describe("Brief description of the website"),
	pages: z
		.array(z.string())
		.describe("List of pages/routes to generate (e.g., home, about, contact)"),
	components: z
		.array(z.string())
		.describe("UI components to include (e.g., navbar, hero, footer)"),
	style: z
		.enum(["minimal", "professional", "creative", "ecommerce"])
		.describe("Design style preference"),
});

/**
 * Create Generator Agent using ADK
 */
export async function createGeneratorAgent() {
	const { runner } = await AgentBuilder.withModel(
		env.LLM_MODEL || "gemini-2.5-flash",
	)
		.withOutputSchema(generatorSchema)
		.build();

	return runner;
}
