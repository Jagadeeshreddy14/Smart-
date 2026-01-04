import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { toast } from "sonner";
import { Upload, FileText, Briefcase, LogOut } from "lucide-react";
import { motion } from "framer-motion";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function CandidateDashboard({ user }) {
  const navigate = useNavigate();
  const [assessments, setAssessments] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [applications, setApplications] = useState([]);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const token = localStorage.getItem("token");
    try {
      const [assessRes, resumeRes, recRes, appRes] = await Promise.all([
        axios.get(`${API}/assessments`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${API}/resumes/my-resumes`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${API}/recommendations/jobs-for-candidate`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${API}/applications/my-applications`, { headers: { Authorization: `Bearer ${token}` } })
      ]);
      setAssessments(assessRes.data);
      setResumes(resumeRes.data);
      setRecommendations(recRes.data);
      setApplications(appRes.data);
    } catch (error) {
      toast.error("Failed to load data");
    }
  };

  const handleResumeUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.name.endsWith('.pdf')) {
      toast.error("Only PDF files are supported");
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const token = localStorage.getItem("token");
      const response = await axios.post(`${API}/resumes/upload`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data"
        }
      });
      toast.success(`Resume uploaded! Skills detected: ${response.data.skills.join(", ")}`);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleStartTest = async (assessmentId) => {
    const token = localStorage.getItem("token");
    try {
      const response = await axios.post(
        `${API}/test-sessions/start`,
        { assessment_id: assessmentId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      navigate(`/test/${response.data.session_id}`);
    } catch (error) {
      toast.error("Failed to start test");
    }
  };

  const handleApply = async (jobId) => {
    if (resumes.length === 0) {
      toast.error("Please upload a resume first");
      return;
    }

    const token = localStorage.getItem("token");
    try {
      const response = await axios.post(
        `${API}/applications/apply`,
        { job_id: jobId, resume_id: resumes[0].id },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(`Applied! Match score: ${(response.data.match_score * 100).toFixed(0)}%`);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Application failed");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    window.location.href = "/";
  };

  return (
    <div className="min-h-screen bg-slate-50" data-testid="candidate-dashboard">
      <nav className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <h1 className="text-2xl font-heading font-bold" data-testid="dashboard-title">Candidate Dashboard</h1>
          <div className="flex items-center gap-4">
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
          <Card data-testid="stat-resumes">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">Resumes</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-heading font-bold">{resumes.length}</div>
            </CardContent>
          </Card>
          <Card data-testid="stat-applications">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">Applications</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-heading font-bold">{applications.length}</div>
            </CardContent>
          </Card>
          <Card data-testid="stat-tests">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">Tests Available</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-heading font-bold">{assessments.length}</div>
            </CardContent>
          </Card>
          <Card data-testid="stat-recommendations">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">Job Matches</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-heading font-bold">{recommendations.length}</div>
            </CardContent>
          </Card>
        </div>

        <Card className="mb-8" data-testid="resume-upload-section">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              Upload Resume
            </CardTitle>
            <CardDescription>Upload your resume for AI-powered skill extraction and job matching</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <input
                type="file"
                accept=".pdf"
                onChange={handleResumeUpload}
                className="hidden"
                id="resume-upload"
                data-testid="resume-file-input"
              />
              <label htmlFor="resume-upload">
                <Button as="span" disabled={uploading} data-testid="upload-resume-btn">
                  {uploading ? "Uploading..." : "Choose PDF File"}
                </Button>
              </label>
              {resumes.length > 0 && (
                <div className="text-sm text-muted-foreground" data-testid="resume-count">
                  {resumes.length} resume(s) uploaded
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card data-testid="assessments-section">
            <CardHeader>
              <CardTitle>Available Assessments</CardTitle>
              <CardDescription>Take tests to showcase your skills</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {assessments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No assessments available</p>
                ) : (
                  assessments.map((assessment) => (
                    <motion.div
                      key={assessment.id}
                      whileHover={{ x: 4 }}
                      className="p-4 border border-slate-200 bg-white"
                      data-testid={`assessment-${assessment.id}`}
                    >
                      <h3 className="font-heading font-semibold mb-1">{assessment.title}</h3>
                      <p className="text-sm text-muted-foreground mb-3">{assessment.description}</p>
                      <div className="flex justify-between items-center">
                        <span className="text-xs text-muted-foreground">{assessment.duration_minutes} minutes</span>
                        <Button size="sm" onClick={() => handleStartTest(assessment.id)} data-testid={`start-test-${assessment.id}`}>
                          Start Test
                        </Button>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          <Card data-testid="recommendations-section">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Briefcase className="h-5 w-5" />
                Recommended Jobs
              </CardTitle>
              <CardDescription>Jobs matching your skills</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {recommendations.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Upload a resume to get recommendations</p>
                ) : (
                  recommendations.slice(0, 5).map((job) => (
                    <motion.div
                      key={job.id}
                      whileHover={{ x: 4 }}
                      className="p-4 border border-slate-200 bg-white"
                      data-testid={`job-${job.id}`}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <h3 className="font-heading font-semibold">{job.title}</h3>
                        <span className="text-xs font-medium px-2 py-1 bg-success/10 text-success" data-testid={`match-score-${job.id}`}>
                          {(job.match_score * 100).toFixed(0)}% Match
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{job.description}</p>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleApply(job.id)}
                        disabled={applications.some(app => app.job_id === job.id)}
                        data-testid={`apply-${job.id}`}
                      >
                        {applications.some(app => app.job_id === job.id) ? "Applied" : "Apply Now"}
                      </Button>
                    </motion.div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}