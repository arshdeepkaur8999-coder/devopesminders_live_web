import { Link } from "react-router-dom";
import {
  Activity, ArrowRight, ArrowUpRight, BrainCircuit, Cloud, Code2,
  GraduationCap, ShieldCheck, Workflow, CheckCircle2, GitBranch, Container,
  ChevronDown, Quote, ServerCog,
} from "lucide-react";
import VoiceAgent from "./VoiceAgent";
import { clients } from "../../constants/clients";
import { testimonials } from "../../constants/testimonials";
import { faqs } from "../../constants/faqs";
import "../../styles/home-refresh.css";

const capabilities = [
  {
    title: "Custom AI development",
    description: "Build LLM applications, knowledge assistants and RAG systems around your own business data.",
    icon: BrainCircuit, path: "/ai-development", label: "Explore AI development",
  },
  {
    title: "Voice AI & intelligent agents",
    description: "Create conversational assistants and intelligent agents that support customers and streamline work.",
    icon: Workflow, path: "/ai-agents", label: "Explore AI agents",
  },
  {
    title: "Workflow automation",
    description: "Connect tools, automate repetitive processes and integrate AI into existing business systems.",
    icon: GitBranch, path: "/ai-solutions", label: "Explore automation",
  },
  {
    title: "Cloud & DevOps",
    description: "Migrate to AWS, Azure or GCP and deliver reliably with CI/CD, Kubernetes and Infrastructure as Code.",
    icon: Cloud, path: "/services", label: "Explore cloud services",
  },
  {
    title: "Software engineering",
    description: "Deliver custom web applications, APIs and backend services designed to grow with your business.",
    icon: Code2, path: "/services", label: "Explore software services",
  },
  {
    title: "Security & reliability",
    description: "Strengthen infrastructure with DevSecOps, observability, monitoring and ongoing technical support.",
    icon: ShieldCheck, path: "/services", label: "Explore infrastructure services",
  },
];

const stack = ["OpenAI", "LangChain", "Python", "AWS", "Azure", "Google Cloud", "Docker", "Kubernetes", "Terraform"];

const delivery = [
  { icon: BrainCircuit, title: "Discover", description: "Understand your goals, existing systems and the problems worth solving." },
  { icon: Code2, title: "Build", description: "Design and develop the solution with a clear scope and practical milestones." },
  { icon: Container, title: "Deploy", description: "Integrate and test the solution in an environment built for reliable delivery." },
  { icon: Activity, title: "Improve", description: "Monitor performance, gather feedback and evolve the solution over time." },
];

export default function HomeLanding() {
  return (
    <main className="dm-home" id="main-content">
      <section className="dm-hero" id="brand" aria-labelledby="dm-hero-title">
        <div className="dm-shell dm-hero-layout">
          <div className="dm-hero-copy">
            <p className="dm-eyebrow dm-eyebrow-light">AI engineering · Automation · Cloud</p>
            <h1 id="dm-hero-title">AI development &amp; cloud solutions <span>built to scale.</span></h1>
            <p className="dm-hero-description">
              DevOps Minders builds intelligent agents, custom software and reliable cloud infrastructure that help businesses work smarter and grow with confidence.
            </p>
            <div className="dm-actions">
              <Link className="dm-button dm-button-primary" to="/contact">Book a consultation <ArrowRight size={19} aria-hidden="true" /></Link>
              <a className="dm-button dm-button-outline" href="#voice-agent">Talk to our AI <ArrowUpRight size={18} aria-hidden="true" /></a>
            </div>
            <ul className="dm-hero-points">
              <li><CheckCircle2 aria-hidden="true" /> Custom-built solutions</li>
              <li><CheckCircle2 aria-hidden="true" /> End-to-end engineering</li>
            </ul>
          </div>

          <div className="dm-dashboard" aria-label="Explore our solution areas">
            <div className="dm-dashboard-top">
              <span><span className="dm-dashboard-mark"><Workflow size={17} aria-hidden="true" /></span> Solution architecture</span>
              <span className="dm-dashboard-caption">From idea to deployment</span>
            </div>
            <Link to="/ai-solutions" className="dm-visual">
              <img src="/assets/ai-image.webp" alt="" width="671" height="448" fetchPriority="high" />
              <div className="dm-visual-content">
                <span className="dm-visual-label">Intelligent systems</span>
                <strong>Build smarter.<br />Move faster.</strong>
                <span className="dm-visual-link">Explore AI solutions <ArrowUpRight size={16} aria-hidden="true" /></span>
              </div>
            </Link>
            <div className="dm-dashboard-grid">
              <Link to="/ai-agents" className="dm-dashboard-tile">
                <span className="dm-dashboard-icon dm-icon-red"><BrainCircuit size={20} aria-hidden="true" /></span>
                <span><strong>AI agents</strong><small>Conversations &amp; actions</small></span>
                <ArrowUpRight size={16} className="dm-dashboard-arrow" aria-hidden="true" />
              </Link>
              <Link to="/ai-development" className="dm-dashboard-tile">
                <span className="dm-dashboard-icon dm-icon-blue"><Code2 size={20} aria-hidden="true" /></span>
                <span><strong>AI applications</strong><small>Models &amp; knowledge</small></span>
                <ArrowUpRight size={16} className="dm-dashboard-arrow" aria-hidden="true" />
              </Link>
              <Link to="/services" className="dm-dashboard-tile dm-dashboard-wide">
                <span className="dm-dashboard-icon dm-icon-purple"><ServerCog size={20} aria-hidden="true" /></span>
                <span><strong>Cloud infrastructure &amp; DevOps</strong><small>Secure, automated delivery</small></span>
                <ArrowUpRight size={16} className="dm-dashboard-arrow" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
        <div className="dm-stack">
          <div className="dm-shell dm-stack-layout">
            <span>Technologies we work with</span>
            <ul>{stack.map((tech) => <li key={tech}>{tech}</li>)}</ul>
          </div>
        </div>
      </section>

      <VoiceAgent />

      <section className="dm-section dm-services" id="services" aria-labelledby="dm-services-title">
        <div className="dm-shell">
          <div className="dm-section-heading">
            <div><p className="dm-eyebrow">Our expertise</p><h2 id="dm-services-title">Technology that moves<br className="dm-desktop-break" /> your business forward.</h2></div>
            <p>From generative AI to cloud-native engineering, we combine the right technologies with thoughtful implementation.</p>
          </div>
          <div className="dm-capability-grid">
            {capabilities.map(({ title, description, icon: Icon, path, label }) => (
              <Link to={path} className="dm-capability" key={title}>
                <span className="dm-capability-icon"><Icon size={25} aria-hidden="true" /></span>
                <h3>{title}</h3>
                <p>{description}</p>
                <span className="dm-card-link">{label} <ArrowUpRight size={16} aria-hidden="true" /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="dm-section dm-work" aria-labelledby="dm-work-title">
        <div className="dm-shell dm-work-layout">
          <div className="dm-work-image">
            <img src="/assets/case-studies-hero.webp" alt="Technology and engineering illustration" width="1374" height="1145" loading="lazy" />
          </div>
          <div>
            <p className="dm-eyebrow">Case studies</p>
            <h2 id="dm-work-title">Real challenges.<br />Practical solutions.</h2>
            <p>Explore our work in AI, automation, software development and infrastructure. See how engineering decisions turn business needs into working systems.</p>
            <Link to="/case-studies" className="dm-button dm-button-dark">View our case studies <ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
        </div>
      </section>

      <section className="dm-section dm-process" id="why-us" aria-labelledby="why-us-heading">
        <div className="dm-shell">
          <div className="dm-section-heading">
            <div><p className="dm-eyebrow">How we work</p><h2 id="why-us-heading">Built with purpose.<br className="dm-desktop-break" /> Delivered with care.</h2></div>
            <p>We focus on clear goals, secure engineering and practical solutions that fit the needs of your team.</p>
          </div>
          <div className="dm-process-grid">
            {delivery.map(({ icon: Icon, title, description }) => (
              <article className="dm-process-step" key={title}>
                <span><Icon size={24} aria-hidden="true" /></span><h3>{title}</h3><p>{description}</p>
              </article>
            ))}
          </div>
          <div className="dm-training">
            <GraduationCap size={30} aria-hidden="true" />
            <div><h3>Build your team's skills</h3><p>Explore practical IT training in AI, software development, cloud computing and automation.</p></div>
            <Link to="/contact" className="dm-text-link">Ask about training <ArrowUpRight size={17} aria-hidden="true" /></Link>
          </div>
        </div>
      </section>

      <section className="dm-section dm-clients" id="clients" aria-labelledby="clients-heading">
        <div className="dm-shell">
          <p className="dm-eyebrow">Our clients</p>
          <h2 id="clients-heading">Teams we work with.</h2>
          <div className="dm-client-grid">
            {clients.map((client) => (
              <a href={client.url} target="_blank" rel="noopener noreferrer" className="dm-client" key={client.id}>
                <strong>{client.name}</strong><span>{client.tag}</span><ArrowUpRight size={15} aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="dm-section dm-testimonials" id="client-testimonials" aria-labelledby="testimonials-heading">
        <div className="dm-shell">
          <p className="dm-eyebrow">Client feedback</p>
          <h2 id="testimonials-heading">What our clients say.</h2>
          <div className="dm-quote-grid">
            {testimonials.map((testimonial) => (
              <figure key={testimonial.id} className="dm-quote">
                <Quote size={24} aria-hidden="true" />
                <blockquote>{testimonial.quote}</blockquote>
                <figcaption><strong>{testimonial.name}</strong><span>{testimonial.role}, {testimonial.company}</span></figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="dm-section dm-faq" id="faq" aria-labelledby="faq-heading">
        <div className="dm-shell dm-faq-layout">
          <div>
            <p className="dm-eyebrow">Frequently asked questions</p>
            <h2 id="faq-heading">Before we get started.</h2>
            <p>Have something else in mind? Tell us about your project and let's discuss what is possible.</p>
            <Link to="/contact" className="dm-text-link">Talk to our team <ArrowRight size={17} aria-hidden="true" /></Link>
          </div>
          <div className="dm-faq-list">
            {faqs.map((faq) => (
              <details key={faq.id} className="dm-faq-item">
                <summary>{faq.question} <ChevronDown size={19} aria-hidden="true" /></summary>
                <p>{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="dm-final">
        <div className="dm-shell dm-final-layout">
          <div><h2>Let's build what comes next.</h2><p>Tell us about your next AI, automation or cloud project.</p></div>
          <Link to="/contact" className="dm-button dm-button-primary">Start a conversation <ArrowRight size={19} aria-hidden="true" /></Link>
        </div>
      </section>
    </main>
  );
}
