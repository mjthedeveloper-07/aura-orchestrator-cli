// ═══════════════════════════════════════════════════════════════════════════
// AURA — Agency Data Store (JSON file-based persistence)
// ═══════════════════════════════════════════════════════════════════════════

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuid } from 'uuid';
import {
  AgencyClient, AgencyProject, AgencyTask, AgencyInvoice,
  AgencySchedule, ContentCalendarItem, LearningRecord, LearnedSkill,
  AgencyDashboard, AgencyConfig, InvoiceStatus, ClientStatus,
  ProjectStatus, TaskStatus, ContentStatus,
} from './types.js';
import type { PipelineState } from './website-pipeline.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, '..', '..', '.agency-data');

// ─── Config defaults ──────────────────────────────────────────────────────

const DEFAULT_CONFIG: AgencyConfig = {
  dataDir: DATA_DIR,
  currency: 'USD',
  taxRate: 0.08,
  invoicePrefix: 'INV-',
  nextInvoiceNumber: 1001,
  defaultPaymentTerms: 30,
  scheduleCheckInterval: 60,
};

// ─── Data file paths ──────────────────────────────────────────────────────

function dataPath(filename: string): string {
  if (!existsSync(DATA_DIR)) {
    mkdirSync(DATA_DIR, { recursive: true });
  }
  return join(DATA_DIR, filename);
}

const FILES = {
  clients: dataPath('clients.json'),
  projects: dataPath('projects.json'),
  tasks: dataPath('tasks.json'),
  invoices: dataPath('invoices.json'),
  schedules: dataPath('schedules.json'),
  content: dataPath('content.json'),
  learning: dataPath('learning.json'),
  skills: dataPath('learned-skills.json'),
  config: dataPath('config.json'),
  pipelines: dataPath('pipelines.json'),
};

// ─── Generic JSON read/write ──────────────────────────────────────────────

function readJSON<T>(path: string, fallback: T): T {
  try {
    if (existsSync(path)) {
      return JSON.parse(readFileSync(path, 'utf-8'));
    }
  } catch { /* ignore corrupt files */ }
  return fallback;
}

function writeJSON<T>(path: string, data: T): void {
  writeFileSync(path, JSON.stringify(data, null, 2));
}

// ─── Agency Data Store ────────────────────────────────────────────────────

export class AgencyStore {
  private config: AgencyConfig;

  constructor(config?: Partial<AgencyConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    if (config?.dataDir) {
      if (!existsSync(config.dataDir)) {
        mkdirSync(config.dataDir, { recursive: true });
      }
    }
  }

  // ─── Config ──────────────────────────────────────────────────────────

  getConfig(): AgencyConfig {
    return readJSON(FILES.config, this.config);
  }

  updateConfig(updates: Partial<AgencyConfig>): AgencyConfig {
    const current = this.getConfig();
    const merged = { ...current, ...updates };
    writeJSON(FILES.config, merged);
    return merged;
  }

  // ─── Clients ─────────────────────────────────────────────────────────

  getClients(): AgencyClient[] {
    return readJSON<AgencyClient[]>(FILES.clients, []);
  }

  getClient(id: string): AgencyClient | undefined {
    return this.getClients().find((c) => c.id === id);
  }

  addClient(data: Omit<AgencyClient, 'id' | 'createdAt' | 'updatedAt'>): AgencyClient {
    const clients = this.getClients();
    const client: AgencyClient = {
      ...data,
      id: uuid(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    clients.push(client);
    writeJSON(FILES.clients, clients);
    return client;
  }

  updateClient(id: string, updates: Partial<AgencyClient>): AgencyClient | undefined {
    const clients = this.getClients();
    const idx = clients.findIndex((c) => c.id === id);
    if (idx < 0) return undefined;
    clients[idx] = { ...clients[idx], ...updates, id, updatedAt: Date.now() };
    writeJSON(FILES.clients, clients);
    return clients[idx];
  }

  deleteClient(id: string): boolean {
    const clients = this.getClients();
    const idx = clients.findIndex((c) => c.id === id);
    if (idx < 0) return false;
    clients.splice(idx, 1);
    writeJSON(FILES.clients, clients);
    return true;
  }

  // ─── Projects ────────────────────────────────────────────────────────

  getProjects(): AgencyProject[] {
    return readJSON<AgencyProject[]>(FILES.projects, []);
  }

  getProject(id: string): AgencyProject | undefined {
    return this.getProjects().find((p) => p.id === id);
  }

  getProjectsByClient(clientId: string): AgencyProject[] {
    return this.getProjects().filter((p) => p.clientId === clientId);
  }

  addProject(data: Omit<AgencyProject, 'id' | 'createdAt' | 'updatedAt' | 'hoursLogged'>): AgencyProject {
    const projects = this.getProjects();
    const project: AgencyProject = {
      ...data,
      id: uuid(),
      hoursLogged: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    projects.push(project);
    writeJSON(FILES.projects, projects);
    return project;
  }

  updateProject(id: string, updates: Partial<AgencyProject>): AgencyProject | undefined {
    const projects = this.getProjects();
    const idx = projects.findIndex((p) => p.id === id);
    if (idx < 0) return undefined;
    projects[idx] = { ...projects[idx], ...updates, id, updatedAt: Date.now() };
    writeJSON(FILES.projects, projects);
    return projects[idx];
  }

  deleteProject(id: string): boolean {
    const projects = this.getProjects();
    const idx = projects.findIndex((p) => p.id === id);
    if (idx < 0) return false;
    projects.splice(idx, 1);
    writeJSON(FILES.projects, projects);
    return true;
  }

  // ─── Tasks ───────────────────────────────────────────────────────────

  getTasks(): AgencyTask[] {
    return readJSON<AgencyTask[]>(FILES.tasks, []);
  }

  getTask(id: string): AgencyTask | undefined {
    return this.getTasks().find((t) => t.id === id);
  }

  getTasksByProject(projectId: string): AgencyTask[] {
    return this.getTasks().filter((t) => t.projectId === projectId);
  }

  getTasksByClient(clientId: string): AgencyTask[] {
    return this.getTasks().filter((t) => t.clientId === clientId);
  }

  addTask(data: Omit<AgencyTask, 'id' | 'createdAt' | 'updatedAt' | 'loggedHours'>): AgencyTask {
    const tasks = this.getTasks();
    const task: AgencyTask = {
      ...data,
      id: uuid(),
      loggedHours: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    tasks.push(task);
    writeJSON(FILES.tasks, tasks);
    return task;
  }

  updateTask(id: string, updates: Partial<AgencyTask>): AgencyTask | undefined {
    const tasks = this.getTasks();
    const idx = tasks.findIndex((t) => t.id === id);
    if (idx < 0) return undefined;
    tasks[idx] = { ...tasks[idx], ...updates, id, updatedAt: Date.now() };
    if (updates.status === 'done' && !tasks[idx].completedAt) {
      tasks[idx].completedAt = Date.now();
    }
    writeJSON(FILES.tasks, tasks);
    return tasks[idx];
  }

  deleteTask(id: string): boolean {
    const tasks = this.getTasks();
    const idx = tasks.findIndex((t) => t.id === id);
    if (idx < 0) return false;
    tasks.splice(idx, 1);
    writeJSON(FILES.tasks, tasks);
    return true;
  }

  // ─── Invoices ────────────────────────────────────────────────────────

  getInvoices(): AgencyInvoice[] {
    return readJSON<AgencyInvoice[]>(FILES.invoices, []);
  }

  getInvoice(id: string): AgencyInvoice | undefined {
    return this.getInvoices().find((i) => i.id === id);
  }

  getInvoicesByClient(clientId: string): AgencyInvoice[] {
    return this.getInvoices().filter((i) => i.clientId === clientId);
  }

  generateInvoice(data: Omit<AgencyInvoice, 'id' | 'number' | 'issuedAt' | 'subtotal' | 'tax' | 'total' | 'taxRate'>): AgencyInvoice {
    const invoices = this.getInvoices();
    const config = this.getConfig();
    const subtotal = data.items.reduce((sum, item) => sum + item.total, 0);
    const tax = subtotal * config.taxRate;
    const total = subtotal + tax;

    const invoice: AgencyInvoice = {
      ...data,
      id: uuid(),
      number: `${config.invoicePrefix}${config.nextInvoiceNumber}`,
      subtotal,
      taxRate: config.taxRate,
      tax,
      total,
      issuedAt: Date.now(),
      status: 'draft',
    };

    // Increment invoice number
    this.updateConfig({ nextInvoiceNumber: config.nextInvoiceNumber + 1 });

    invoices.push(invoice);
    writeJSON(FILES.invoices, invoices);
    return invoice;
  }

  updateInvoice(id: string, updates: Partial<AgencyInvoice>): AgencyInvoice | undefined {
    const invoices = this.getInvoices();
    const idx = invoices.findIndex((i) => i.id === id);
    if (idx < 0) return undefined;
    invoices[idx] = { ...invoices[idx], ...updates, id };
    writeJSON(FILES.invoices, invoices);
    return invoices[idx];
  }

  // ─── Schedules ───────────────────────────────────────────────────────

  getSchedules(): AgencySchedule[] {
    return readJSON<AgencySchedule[]>(FILES.schedules, []);
  }

  getSchedule(id: string): AgencySchedule | undefined {
    return this.getSchedules().find((s) => s.id === id);
  }

  addSchedule(data: Omit<AgencySchedule, 'id' | 'createdAt' | 'runCount' | 'successCount'>): AgencySchedule {
    const schedules = this.getSchedules();
    const schedule: AgencySchedule = {
      ...data,
      id: uuid(),
      createdAt: Date.now(),
      runCount: 0,
      successCount: 0,
    };
    schedules.push(schedule);
    writeJSON(FILES.schedules, schedules);
    return schedule;
  }

  updateSchedule(id: string, updates: Partial<AgencySchedule>): AgencySchedule | undefined {
    const schedules = this.getSchedules();
    const idx = schedules.findIndex((s) => s.id === id);
    if (idx < 0) return undefined;
    schedules[idx] = { ...schedules[idx], ...updates, id };
    writeJSON(FILES.schedules, schedules);
    return schedules[idx];
  }

  deleteSchedule(id: string): boolean {
    const schedules = this.getSchedules();
    const idx = schedules.findIndex((s) => s.id === id);
    if (idx < 0) return false;
    schedules.splice(idx, 1);
    writeJSON(FILES.schedules, schedules);
    return true;
  }

  // ─── Content Calendar ───────────────────────────────────────────────

  getContentItems(): ContentCalendarItem[] {
    return readJSON<ContentCalendarItem[]>(FILES.content, []);
  }

  getContentItem(id: string): ContentCalendarItem | undefined {
    return this.getContentItems().find((c) => c.id === id);
  }

  getContentByClient(clientId: string): ContentCalendarItem[] {
    return this.getContentItems().filter((c) => c.clientId === clientId);
  }

  addContentItem(data: Omit<ContentCalendarItem, 'id' | 'createdAt'>): ContentCalendarItem {
    const items = this.getContentItems();
    const item: ContentCalendarItem = {
      ...data,
      id: uuid(),
      createdAt: Date.now(),
    };
    items.push(item);
    writeJSON(FILES.content, items);
    return item;
  }

  updateContentItem(id: string, updates: Partial<ContentCalendarItem>): ContentCalendarItem | undefined {
    const items = this.getContentItems();
    const idx = items.findIndex((c) => c.id === id);
    if (idx < 0) return undefined;
    items[idx] = { ...items[idx], ...updates, id };
    writeJSON(FILES.content, items);
    return items[idx];
  }

  deleteContentItem(id: string): boolean {
    const items = this.getContentItems();
    const idx = items.findIndex((c) => c.id === id);
    if (idx < 0) return false;
    items.splice(idx, 1);
    writeJSON(FILES.content, items);
    return true;
  }

  // ─── Learning Records ───────────────────────────────────────────────

  getLearningRecords(): LearningRecord[] {
    return readJSON<LearningRecord[]>(FILES.learning, []);
  }

  addLearningRecord(data: Omit<LearningRecord, 'id' | 'createdAt'>): LearningRecord {
    const records = this.getLearningRecords();
    const record: LearningRecord = {
      ...data,
      id: uuid(),
      createdAt: Date.now(),
    };
    records.push(record);
    writeJSON(FILES.learning, records);
    return record;
  }

  getLearnedSkills(): LearnedSkill[] {
    return readJSON<LearnedSkill[]>(FILES.skills, []);
  }

  addLearnedSkill(skill: LearnedSkill): void {
    const skills = this.getLearnedSkills();
    skills.push(skill);
    writeJSON(FILES.skills, skills);
  }

  updateLearnedSkill(id: string, updates: Partial<LearnedSkill>): LearnedSkill | undefined {
    const skills = this.getLearnedSkills();
    const idx = skills.findIndex((s) => s.id === id);
    if (idx < 0) return undefined;
    skills[idx] = { ...skills[idx], ...updates, id };
    writeJSON(FILES.skills, skills);
    return skills[idx];
  }

  // ─── Website Pipelines ────────────────────────────────────────────

  getPipelines(): PipelineState[] {
    return readJSON<PipelineState[]>(FILES.pipelines, []);
  }

  getPipelineByProject(projectId: string): PipelineState | undefined {
    return this.getPipelines().find((p) => p.projectId === projectId);
  }

  savePipeline(pipeline: PipelineState): void {
    const pipelines = this.getPipelines();
    const idx = pipelines.findIndex((p) => p.projectId === pipeline.projectId);
    if (idx >= 0) {
      pipelines[idx] = pipeline;
    } else {
      pipelines.push(pipeline);
    }
    writeJSON(FILES.pipelines, pipelines);
  }

  deletePipeline(projectId: string): boolean {
    const pipelines = this.getPipelines();
    const idx = pipelines.findIndex((p) => p.projectId === projectId);
    if (idx < 0) return false;
    pipelines.splice(idx, 1);
    writeJSON(FILES.pipelines, pipelines);
    return true;
  }

  // ─── Dashboard Aggregation ──────────────────────────────────────────

  getDashboard(): AgencyDashboard {
    const clients = this.getClients();
    const projects = this.getProjects();
    const tasks = this.getTasks();
    const invoices = this.getInvoices();
    const content = this.getContentItems();
    const schedules = this.getSchedules();
    const learning = this.getLearningRecords();
    const learnedSkills = this.getLearnedSkills();

    const now = Date.now();
    const thisMonth = new Date().getMonth();
    const thisYear = new Date().getFullYear();

    return {
      clients: {
        total: clients.length,
        active: clients.filter((c) => c.status === 'active' || c.status === 'retainer' || c.status === 'onboarding').length,
        leads: clients.filter((c) => c.status === 'lead' || c.status === 'prospect').length,
        newThisMonth: clients.filter((c) => {
          const d = new Date(c.createdAt);
          return d.getMonth() === thisMonth && d.getFullYear() === thisYear;
        }).length,
      },
      projects: {
        total: projects.length,
        active: projects.filter((p) => p.status === 'in-progress' || p.status === 'planning' || p.status === 'review').length,
        completed: projects.filter((p) => p.status === 'completed').length,
        byType: projects.reduce((acc, p) => {
          acc[p.type] = (acc[p.type] || 0) + 1;
          return acc;
        }, {} as Record<string, number>),
      },
      tasks: {
        total: tasks.length,
        todo: tasks.filter((t) => t.status === 'backlog' || t.status === 'todo').length,
        inProgress: tasks.filter((t) => t.status === 'in-progress' || t.status === 'review').length,
        done: tasks.filter((t) => t.status === 'done').length,
        overdue: tasks.filter((t) => t.dueDate && t.dueDate < now && t.status !== 'done').length,
      },
      revenue: {
        thisMonth: invoices.filter((i) => {
          const d = new Date(i.issuedAt);
          return d.getMonth() === thisMonth && d.getFullYear() === thisYear && i.status === 'paid';
        }).reduce((sum, i) => sum + i.total, 0),
        thisQuarter: invoices.filter((i) => {
          const d = new Date(i.issuedAt);
          const qStart = Math.floor(thisMonth / 3) * 3;
          return d.getMonth() >= qStart && d.getMonth() < qStart + 3 && d.getFullYear() === thisYear && i.status === 'paid';
        }).reduce((sum, i) => sum + i.total, 0),
        thisYear: invoices.filter((i) => {
          const d = new Date(i.issuedAt);
          return d.getFullYear() === thisYear && i.status === 'paid';
        }).reduce((sum, i) => sum + i.total, 0),
        pending: invoices.filter((i) => i.status === 'sent' || i.status === 'draft').reduce((sum, i) => sum + i.total, 0),
        overdue: invoices.filter((i) => i.status === 'overdue').reduce((sum, i) => sum + i.total, 0),
      },
      content: {
        scheduled: content.filter((c) => c.status === 'scheduled').length,
        published: content.filter((c) => c.status === 'published').length,
        drafts: content.filter((c) => c.status === 'draft').length,
      },
      schedules: {
        total: schedules.length,
        active: schedules.filter((s) => s.enabled).length,
      },
      learning: {
        totalRecords: learning.length,
        skillsGenerated: learnedSkills.length,
      },
    };
  }
}

// ─── Singleton ────────────────────────────────────────────────────────────

let instance: AgencyStore;
export function getAgencyStore(config?: Partial<AgencyConfig>): AgencyStore {
  if (!instance) instance = new AgencyStore(config);
  return instance;
}
