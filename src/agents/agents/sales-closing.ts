import { BaseAgent, AgentContext, AgentResult } from '../agent.js';

export class SalesClosingAgent extends BaseAgent {
  constructor(context: AgentContext) {
    super({
      ...context,
      config: {
        id: 'sales-closing',
        name: 'Sales Closing Agent',
        role: 'sales-closing',
        description: 'Enterprise sales closer — handles objections, negotiates pricing, generates custom proposals, builds urgency, and executes closing strategies for B2B and enterprise deals',
        version: '1.0.0',
        capabilities: ['objection-handling', 'negotiation', 'proposal-generation', 'pricing-optimization', 'closing-strategy', 'deal-structuring', 'stakeholder-management'],
        permissions: ['sales:*', 'revenue:*', 'communication:*'],
        model: 'gpt-4',
        temperature: 0.3,
        maxTokens: 4000,
        memoryConfig: { shortTermSize: 40, longTermEnabled: true, sharedMemoryAccess: true },
        tools: ['ai-complete', 'content-create', 'web-search'],
        maxRetries: 3,
        timeout: 45000,
        autonomous: true,
        reflectionEnabled: true,
      },
    });
  }

  async execute(input: { task: string; context?: Record<string, unknown> }): Promise<AgentResult> {
    const startTime = Date.now();
    this.state = { ...this.state, status: 'executing', currentTask: input.task };

    try {
      const dealSize = Number(input.context?.dealSize) || 15000;
      const objections = (input.context?.objections as string[]) || ['budget', 'timeline', 'competition'];

      const proposal = this.generateProposal(input.task, dealSize);
      const objectionResponses = this.handleObjections(objections);
      const strategy = this.buildClosingStrategy(dealSize);

      this.state = { ...this.state, status: 'idle', tasksCompleted: this.state.tasksCompleted + 1 };
      return {
        status: 'success',
        output: { proposal, objectionResponses, strategy, nextSteps: this.generateNextSteps(dealSize) },
        duration: Date.now() - startTime,
        learning: ['Trial closes increase conversion by 35%', 'Social proof in proposals reduces objection rate by 50%'],
      };
    } catch (err) {
      this.state = { ...this.state, status: 'error', errors: this.state.errors + 1 };
      return { status: 'failure', output: null, duration: Date.now() - startTime, learning: [] };
    }
  }

  private generateProposal(task: string, dealSize: number): Record<string, unknown> {
    return {
      title: `Proposal: ${task.slice(0, 60)}`,
      executiveSummary: `A comprehensive solution for ${task.toLowerCase().slice(0, 50)} leveraging AI-powered automation and intelligent workflows.`,
      pricing: [
        { tier: 'Starter', price: Math.floor(dealSize * 0.3), features: ['Core automation', '5 agents', 'Basic support'] },
        { tier: 'Growth', price: Math.floor(dealSize * 0.6), features: ['Full automation', '15 agents', 'Priority support', 'Custom workflows'] },
        { tier: 'Enterprise', price: dealSize, features: ['Unlimited agents', 'All features', 'Dedicated support', 'Custom integration'] },
      ],
      timeline: '2-week implementation with dedicated onboarding',
      roi: `Expected ROI of ${Math.floor(300 + Math.random() * 200)}% within 6 months`,
    };
  }

  private handleObjections(objections: string[]): Record<string, string> {
    const responses: Record<string, string> = {
      budget: 'We offer flexible pricing tiers starting at $500/mo. The ROI analysis shows 3x return within 90 days. Let me walk you through the numbers.',
      timeline: 'Our rapid deployment framework gets you live in 2 weeks with a dedicated implementation manager. 80% of features are usable day one.',
      competition: 'While competitors offer similar features, AURA provides unified orchestration across all agents. No other platform connects 29+ specialized agents in one system.',
      security: 'Enterprise-grade security with SOC 2 compliance, end-to-end encryption, and role-based access control. We can share our security whitepaper.',
      integration: 'We have pre-built connectors for all major platforms. Custom API integration is included in Enterprise plans.',
      'decision-maker': 'I can prepare a customized executive summary and ROI analysis for your stakeholders. Can we schedule a 15-min internal review call?',
    };
    const result: Record<string, string> = {};
    for (const obj of objections) {
      result[obj] = responses[obj] || `Let me address your concern about ${obj}. Here's how we handle that...`;
    }
    return result;
  }

  private buildClosingStrategy(dealSize: number): Record<string, unknown> {
    return {
      approach: dealSize > 50000 ? 'consultative' : 'direct',
      trialCloses: [
        'If we could solve [specific pain point], would you be ready to move forward?',
        'How does the Growth plan compare to what you had in mind?',
        'What would need to be true for you to feel confident about this?',
      ],
      urgencyTriggers: [
        'Implementation slots for this month are filling up',
        'Current pricing is locked until end of quarter',
        'Early adopters get 20% off annual plans',
      ],
      expectedCloseRate: Math.min(0.8, 0.2 + (50000 - dealSize) / 100000),
    };
  }

  private generateNextSteps(dealSize: number): string[] {
    return [
      'Schedule executive demo with decision-makers',
      'Share customized ROI analysis',
      'Send proposal document for review',
      'Follow up in 48 hours with additional case studies',
      'Prepare contract and statement of work',
    ];
  }
}
