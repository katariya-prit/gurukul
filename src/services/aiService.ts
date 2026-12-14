const AI_URL = import.meta.env.VITE_AI_URL || "http://localhost:3333";

export interface StudentAiSuggestions {
  trajectory: string;
  target_level: number;
  headline: string;
  action_items: string[];
  focus_areas: string[];
  strengths: string[];
}

export interface DatabaseHealth {
  status: string;
  latency_ms: number;
  target: string;
}

export interface AiHealth {
  status: string;
  database?: DatabaseHealth;
  version: string;
  trained_at: string | null;
  last_batch_at: string | null;
  is_batch_running?: boolean;
  student_count: number | null;
  backend: string;
  uptime_seconds: number;
  memory_used_mb: number;
  memory_total_mb: number;
}

export interface StudentPrediction {
  student_id: number;
  student_name?: string | null;
  predicted_days_to_next_level: number;
  confidence: number;
  levelled_up_within_30_days: boolean;
  at_risk: boolean;
  risk_reason?: string | null;
  trajectory?: string;
  suggestions?: StudentAiSuggestions;
  computed_at?: string | null;
}

export interface SectionStudentPrediction {
  student_id: number;
  student_name?: string | null;
  predicted_days_to_next_level: number | null;
  confidence: number | null;
  at_risk: boolean;
  risk_reason: string | null;
  trajectory?: string;
  suggestions?: StudentAiSuggestions;
  absent_week_ratio: number | null;
  consistency_score: number | null;
  current_points: number | null;
  computed_at: string | null;
}

export interface SectionSummary {
  section_id: number;
  total_students: number;
  at_risk_count: number;
  levelling_soon_count: number;
  accelerated_count?: number;
  avg_days_to_next_level: number | null;
  section_recommendation?: string;
  last_batch_at: string | null;
  students: SectionStudentPrediction[];
}

export interface StudentsListResponse {
  count: number;
  students: SectionStudentPrediction[];
}

export interface BatchResponse {
  status: string;
  message: string;
}

function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const aiGet = async <T>(path: string): Promise<T> => {
  const res = await fetch(`${AI_URL}${path}`, {
    cache: "no-store",
    headers: getAuthHeaders(),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`AI service ${path} -> ${res.status} ${text}`);
  }
  return res.json() as Promise<T>;
};

export const aiService = {
  getHealth: (): Promise<AiHealth> => aiGet<AiHealth>("/health"),

  getStudentPrediction: (studentId: number): Promise<StudentPrediction> =>
    aiGet<StudentPrediction>(`/predictions/student/${studentId}`),

  getSectionSummary: (sectionId: number): Promise<SectionSummary> =>
    aiGet<SectionSummary>(`/predictions/section/${sectionId}/summary`),

  getAllStudents: (params?: {
    section_id?: number;
    department_id?: number;
    trajectory?: string;
    at_risk_only?: boolean;
    limit?: number;
  }): Promise<StudentsListResponse> => {
    const search = new URLSearchParams();
    if (params?.section_id != null) search.set("section_id", String(params.section_id));
    if (params?.department_id != null) search.set("department_id", String(params.department_id));
    if (params?.trajectory) search.set("trajectory", params.trajectory);
    if (params?.at_risk_only) search.set("at_risk_only", "true");
    if (params?.limit != null) search.set("limit", String(params.limit));
    const qs = search.toString();
    return aiGet<StudentsListResponse>(`/predictions/students${qs ? `?${qs}` : ""}`);
  },

  triggerBatch: async (): Promise<BatchResponse> => {
    const token = localStorage.getItem("token");
    const res = await fetch(`${AI_URL}/predict/batch`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: "{}",
    });
    if (!res.ok) throw new Error(`Batch trigger failed: ${res.status}`);
    return res.json() as Promise<BatchResponse>;
  },
};
