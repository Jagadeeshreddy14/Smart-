import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { toast } from "sonner";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Briefcase, Users, AlertTriangle, TrendingUp, LogOut } from "lucide-react";
import { motion } from "framer-motion";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const COLORS = ['#2563eb', '#10b981', '#f59e0b', '#ef4444'];

export default function RecruiterDashboard({ user }) {
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState(null);
  const [jobs, setJobs] = useState([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const token = localStorage.getItem("token");
    try {
      const [analyticsRes, jobsRes] = await Promise.all([
        axios.get(`${API}/analytics/recruiter-dashboard`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${API}/jobs`, { headers: { Authorization: `Bearer ${token}` } })
      ]);
      setAnalytics(analyticsRes.data);
      setJobs(jobsRes.data);
    } catch (error) {
      toast.error("Failed to load dashboard data");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    window.location.href = "/";
  };

  if (!analytics) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-slate-50" data-testid="recruiter-dashboard">
      <nav className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <h1 className="text-2xl font-heading font-bold" data-testid="dashboard-title">Recruiter Dashboard</h1>
          <div className="flex items-center gap-4">
            <Button variant="outline" onClick={() => navigate("/jobs")} data-testid="manage-jobs-btn">
              <Briefcase className="h-4 w-4 mr-2" />
              Manage Jobs
            </Button>
            <span className="text-sm text-muted-foreground" data-testid="user-name">Welcome, {user.name}</span>
            <Button variant="outline" size="sm" onClick={handleLogout} data-testid="logout-btn">
              <LogOut className="h-4 w-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card data-testid="stat-jobs">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Jobs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-heading font-bold">{analytics.total_jobs}</div>
            </CardContent>
          </Card>
          <Card data-testid="stat-applications">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">Applications</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-heading font-bold">{analytics.total_applications}</div>
            </CardContent>
          </Card>
          <Card data-testid="stat-match-score">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">Avg Match Score</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-heading font-bold">{analytics.avg_match_score}%</div>
            </CardContent>
          </Card>
          <Card data-testid="stat-cheating">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">High Cheating Risk</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-heading font-bold text-destructive">{analytics.high_cheating_count}</div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <Card data-testid="top-candidates-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Top Candidates
              </CardTitle>
              <CardDescription>Highest matching candidates across all jobs</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {analytics.top_candidates.slice(0, 5).map((candidate, index) => (
                  <motion.div
                    key={candidate.candidate_id}
                    whileHover={{ x: 4 }}
                    className="flex justify-between items-center p-3 border border-slate-200 bg-white"
                    data-testid={`top-candidate-${index}`}
                  >
                    <div>
                      <div className="font-heading font-semibold">{candidate.candidate_name}</div>
                      <div className="text-xs text-muted-foreground">Candidate ID: {candidate.candidate_id.slice(0, 8)}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-success">{(candidate.match_score * 100).toFixed(0)}%</div>
                      <div className="text-xs text-muted-foreground">Match</div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card data-testid="active-jobs-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Briefcase className="h-5 w-5" />
                Active Job Postings
              </CardTitle>
              <CardDescription>Your current job openings</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {jobs.slice(0, 5).map((job) => (
                  <motion.div
                    key={job.id}
                    whileHover={{ x: 4 }}
                    className="p-3 border border-slate-200 bg-white cursor-pointer"
                    onClick={() => navigate(`/candidates/${job.id}`)}
                    data-testid={`job-${job.id}`}
                  >
                    <div className="font-heading font-semibold mb-1">{job.title}</div>
                    <div className="text-sm text-muted-foreground mb-2 line-clamp-1">{job.description}</div>
                    <div className="flex gap-2 flex-wrap">
                      {job.required_skills.slice(0, 3).map((skill, idx) => (
                        <span key={idx} className="text-xs px-2 py-1 bg-slate-100 text-slate-700">
                          {skill}
                        </span>
                      ))}
                    </div>
                  </motion.div>
                ))}
                {jobs.length === 0 && (
                  <p className="text-sm text-muted-foreground">No active jobs. Create one to get started!</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
