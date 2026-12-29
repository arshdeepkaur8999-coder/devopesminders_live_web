// Public, company-specific knowledge for the browser voice demonstration.
// This is intentionally a bounded answer engine, not a generative language model.
const TOPICS = [
  { id: "voice", pattern: /\b(voice|speech|voicebot|voice bot|phone|calls?|call center|conversational)\b/, answer: "We build conversational voice agents for business inquiries, customer support, and inbound or outbound call workflows. We can connect the agent to your business systems, design its conversation flow, and tailor the solution to your requirements.", next: "Would you like to discuss a customer support or business inquiry voice agent?" },
  { id: "rag", pattern: /\b(rag|chatbots?|chat bots?|knowledge base|knowledge assistant|documents?|retrieval|vector|llm)\b/, answer: "DevOpsMinders develops custom AI knowledge assistants and RAG chatbots that retrieve relevant information from business documents and approved knowledge sources. We can help with data ingestion, search, answer grounding, and integration with your application.", next: "Would you like to build a chatbot for your own business information?" },
  { id: "automation", pattern: /\b(automat\w*|workflow|integration|integrate|n8n|zapier|repetitive|api integrations?)\b/, answer: "We help businesses automate repetitive processes, connect applications and APIs, and integrate AI into existing workflows. We begin by understanding the process and designing an automation that fits your systems.", next: "Which business process would you like to automate?" },
  { id: "cloud", pattern: /\b(cloud|devops|aws|azure|gcp|kubernetes|docker|terraform|infrastructure|cicd|ci cd|deployment|deploy|migration|monitoring|devsecops)\b/, answer: "Our cloud and DevOps services cover infrastructure migration and management, deployment pipelines, containers, Kubernetes, infrastructure as code, security and monitoring. We work with AWS, Microsoft Azure and Google Cloud.", next: "Are you planning a cloud migration or looking to improve your existing infrastructure?" },
  { id: "software", pattern: /\b(software|websites?|web app|web applications?|backend|front ?end|apis?|mobile|django|fastapi|python|react|development)\b/, answer: "We develop custom web applications, backend services, APIs, and scalable software solutions. Our team can help from requirements and architecture through development, testing, and deployment.", next: "What kind of application are you planning to build?" },
  { id: "training", pattern: /\b(training|course|learn|internship|student|industrial training|classes|workshop)\b/, answer: "DevOpsMinders offers practical IT training covering AI, machine learning, cloud computing, DevOps, software development, and automation. Contact the team for current program details and availability.", next: "Which technology would you like to learn?" },
  { id: "ai", pattern: /\b(ai|artificial intelligence|machine learning|gen ai|generative ai|models?|agents?)\b/, answer: "We build practical AI solutions, including custom AI and machine learning applications, intelligent agents, document-based knowledge assistants, RAG chatbots, and workflow automation. The goal is to integrate useful AI into your business processes.", next: "Are you interested in a voice agent, chatbot, or business automation?" },
];
const OVERVIEW = "DevOpsMinders is an AI, software and cloud solutions company based in Ludhiana, Punjab, India. We help businesses build intelligent AI agents, custom software, RAG chatbots, automate workflows and deliver reliable cloud infrastructure. We work with businesses in India and internationally.";
const CONTACT = "You can contact DevOpsMinders through the Contact page at devopsminders dot com, or email info at devopsminders dot com.";
const PROCESS = "We start with a discovery conversation to understand your goals, then define the scope and architecture, build and test the solution, deploy it, and improve it after launch.";
const normalize = (value) => String(value ?? "").toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();

export function answerCompanyQuestion(input, previousTopic = null) {
  const q = normalize(input).slice(0, 300);
  if (!q) return { text: "Please ask a question about DevOpsMinders or its services.", topic: previousTopic };
  // Never use user text verbatim in spoken output. Only curated public company facts are spoken.
  if (/\b(price|prices|pricing|cost|quote|budget|charge|charges|rate|rates|how much|timeline|how long|duration|estimate|time frame)\b/.test(q)) {
    const context = TOPICS.find((topic) => topic.id === previousTopic);
    const label = context ? "For this type of project, " : "";
    return { text: label + "pricing and timelines depend on your requirements and project scope. The team can discuss your needs and provide a tailored estimate. " + CONTACT, topic: previousTopic };
  }
  if (/\b(contact|email|e mail|address|location|located|where|office|phone number|reach|consultation|book a meeting|appointment)\b/.test(q)) return { text: "We are based in Ludhiana, Punjab, India, and work remotely with clients in India and internationally. " + CONTACT, topic: "contact" };
  if (/\b(how do you work|process|approach|project delivery|how to get started|how do i start|next steps|how to start)\b/.test(q)) return { text: PROCESS + " " + CONTACT, topic: "process" };
  const withoutBrand = q.replace(/\bdev\s*ops\s*minders\b/g, "");
  const topic = TOPICS.find((item) => item.pattern.test(withoutBrand));
  if (topic) return { text: topic.answer + " " + topic.next, topic: topic.id };
  // Explicit company questions take precedence over the word "devops" in the brand name.
  if (/\b(what is|who is|explain|tell me about|introduce|overview of|what does|about)\b.*\b(dev\s*ops\s*minders|your company|your firm|your business|this company)\b/.test(q) ||
      /\b(what do you do|what services|services do you offer|what kind of services|how can you help|what can you do)\b/.test(q)) return { text: OVERVIEW + " What kind of solution are you interested in?", topic: "overview" };
  if (/^(hi|hello|hey|good morning|good afternoon|good evening)(\s|$)/.test(q)) return { text: "Hello! I am the DevOpsMinders browser voice demo. " + OVERVIEW + " What would you like to know?", topic: "overview" };
  if (/\b(thanks|thank you|thankyou)\b/.test(q)) return { text: "You're welcome. Ask me another question about our services, or contact our team to discuss your project.", topic: previousTopic };
  const followup = TOPICS.find((item) => item.id === previousTopic);
  if (followup && /\b(more|details|elaborate|explain|how does it work|tell me how|yes|sure)\b/.test(q)) return { text: followup.answer + " " + PROCESS + " " + CONTACT, topic: followup.id };
  return { text: "I can explain DevOpsMinders and our voice AI, RAG chatbots, automation, cloud, software and training services. For anything more specific, " + CONTACT + " What would you like to know about our services?", topic: previousTopic };
}
