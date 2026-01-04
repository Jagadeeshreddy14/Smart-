import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { toast } from "sonner";
import { ArrowLeft, AlertTriangle, CheckCircle, FileText } from "lucide-react";
import { motion } from "framer-motion";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function CandidateReview({ user }) {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const [job, setJob] = useState(null);
  const [applications, setApplications] = useState([]);
  const [recommendations, setRecommendations] = useState([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const token = localStorage.getItem("token");
    try {
      const [jobRes, appRes, recRes] = await Promise.all([
        axios.get(`${API}/jobs/${jobId}`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${API}/applications/job/${jobId}`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${API}/recommendations/candidates-for-job/${jobId}`, { headers: { Authorization: `Bearer ${token}` } })
      ]);
      setJob(jobRes.data);
      setApplications(appRes.data);
      setRecommendations(recRes.data);
    } catch (error) {
      toast.error("Failed to load candidate data");
    }
  };

  if (!job) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  const getCheatingRiskColor = (probability) => {
    if (probability > 0.5) return "text-destructive";
    if (probability > 0.3) return "text-warning";
    return "text-success";
  };

  const getCheatingRiskLabel = (probability) => {
    if (probability > 0.5) return "High";
    if (probability > 0.3) return "Medium";
    return "Low";
  };

  return (
    <div className="min-h-screen bg-slate-50" data-testid="candidate-review-page">
      <nav className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-4">
            <Button variant="outline" size="sm" onClick={() => navigate("/jobs")} data-testid="back-btn">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
            <div>
              <h1 className="text-2xl font-heading font-bold" data-testid="job-title">{job.title}</h1>
              <p className="text-sm text-muted-foreground">Review candidates for this position</p>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-6 py-8">
        <Tabs defaultValue="applications" className="w-full">
          <TabsList className="mb-6" data-testid="tabs-list">
            <TabsTrigger value="applications" data-testid="applications-tab">
              Applications ({applications.length})
            </TabsTrigger>
            <TabsTrigger value="recommendations" data-testid="recommendations-tab">
              Recommendations ({recommendations.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="applications" data-testid="applications-content">
            <div className="space-y-6">
              {applications.length === 0 ? (
                <Card>
                  <CardContent className="p-12 text-center">
                    <p className="text-muted-foreground">No applications yet for this job</p>
                  </CardContent>
                </Card>
              ) : (
                applications.map((app) => (
                  <motion.div
                    key={app.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    data-testid={`application-${app.id}`}
                  >
                    <Card>
                      <CardHeader>
                        <div className="flex justify-between items-start">
                          <div>
                            <CardTitle className="text-xl" data-testid={`candidate-name-${app.id}`}>
                              {app.candidate?.name || "Unknown Candidate"}
                            </CardTitle>
                            <p className="text-sm text-muted-foreground">{app.candidate?.email}</p>
                          </div>
                          <div className="text-right">
                            <div className="text-2xl font-heading font-bold text-success" data-testid={`match-score-${app.id}`}>
                              {(app.match_score * 100).toFixed(0)}%
                            </div>
                            <div className="text-xs text-muted-foreground">Match Score</div>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div>
                            <h3 className="font-heading font-semibold mb-3 flex items-center gap-2">
                              <FileText className="h-4 w-4" />
                              Skills
                            </h3>
                            <div className="flex flex-wrap gap-2">
                              {app.resume?.skills.map((skill, idx) => (
                                <span
                                  key={idx}
                                  className="text-xs px-2 py-1 bg-slate-100 text-slate-700"
                                  data-testid={`skill-${app.id}-${idx}`}
                                >
                                  {skill}
                                </span>
                              ))}
                            </div>
                            <div className="mt-4 space-y-2 text-sm">
                              <div>
                                <span className="font-medium">Experience:</span> {app.resume?.experience_years || 0} years
                              </div>
                              <div>
                                <span className="font-medium">Education:</span> {app.resume?.education || "Not specified"}
                              </div>
                            </div>
                          </div>

                          <div>
                            <h3 className="font-heading font-semibold mb-3">Test Performance</h3>
                            {app.test_sessions && app.test_sessions.length > 0 ? (
                              <div className="space-y-3">
                                {app.test_sessions.map((session, idx) => (
                                  <div key={idx} className="p-3 border border-slate-200 bg-white" data-testid={`test-session-${app.id}-${idx}`}>
                                    <div className="flex justify-between items-center mb-2">
                                      <span className="text-sm font-medium">Test Score</span>
                                      <span className="text-lg font-bold">{session.score}%</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                      <span className="text-sm">Cheating Risk</span>
                                      <span className={`text-sm font-medium ${getCheatingRiskColor(session.cheating_probability || 0)}`}>
                                        {getCheatingRiskLabel(session.cheating_probability || 0)}
                                      </span>
                                    </div>
                                    {session.cheating_probability > 0.3 && (
                                      <div className="mt-2 flex items-start gap-2 text-xs text-warning">
                                        <AlertTriangle className="h-3 w-3 mt-0.5 flex-shrink-0" />
                                        <span>Tab switches: {session.tab_switches}</span>
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-sm text-muted-foreground">No test results available</p>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))
              )}
            </div>
          </TabsContent>

          <TabsContent value="recommendations" data-testid="recommendations-content">
            <div className="space-y-6">
              {recommendations.length === 0 ? (
                <Card>
                  <CardContent className="p-12 text-center">
                    <p className="text-muted-foreground">No candidate recommendations available</p>
                  </CardContent>
                </Card>
              ) : (
                recommendations.map((rec) => (
                  <motion.div
                    key={rec.candidate.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    data-testid={`recommendation-${rec.candidate.id}`}
                  >
                    <Card>
                      <CardHeader>
                        <div className="flex justify-between items-start">
                          <div>
                            <CardTitle className="text-xl">{rec.candidate.name}</CardTitle>
                            <p className="text-sm text-muted-foreground">{rec.candidate.email}</p>
                          </div>
                          <div className="text-right">
                            <div className="text-2xl font-heading font-bold text-info">
                              {(rec.match_score * 100).toFixed(0)}%
                            </div>
                            <div className="text-xs text-muted-foreground">Potential Match</div>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div>
                          <h3 className="font-heading font-semibold mb-3">Skills</h3>
                          <div className="flex flex-wrap gap-2">
                            {rec.resume.skills.map((skill, idx) => (
                              <span key={idx} className="text-xs px-2 py-1 bg-slate-100 text-slate-700">
                                {skill}
                              </span>
                            ))}
                          </div>
                          <div className="mt-4 text-sm text-muted-foreground">
                            {rec.resume.experience_years} years of experience
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
