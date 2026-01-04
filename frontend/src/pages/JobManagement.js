import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "../components/ui/dialog";
import { toast } from "sonner";
import { Plus, ArrowLeft } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function JobManagement({ user }) {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);
  const [showDialog, setShowDialog] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    required_skills: "",
    experience_required: 0
  });

  useEffect(() => {
    fetchJobs();
  }, []);

  const fetchJobs = async () => {
    const token = localStorage.getItem("token");
    try {
      const response = await axios.get(`${API}/jobs`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setJobs(response.data);
    } catch (error) {
      toast.error("Failed to load jobs");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem("token");

    const jobData = {
      ...formData,
      required_skills: formData.required_skills.split(",").map(s => s.trim()).filter(s => s)
    };

    try {
      await axios.post(`${API}/jobs`, jobData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success("Job created successfully!");
      setShowDialog(false);
      setFormData({ title: "", description: "", required_skills: "", experience_required: 0 });
      fetchJobs();
    } catch (error) {
      toast.error("Failed to create job");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50" data-testid="job-management-page">
      <nav className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-4">
            <Button variant="outline" size="sm" onClick={() => navigate("/recruiter")} data-testid="back-btn">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
            <h1 className="text-2xl font-heading font-bold" data-testid="page-title">Job Management</h1>
          </div>
          <Dialog open={showDialog} onOpenChange={setShowDialog}>
            <DialogTrigger asChild>
              <Button data-testid="create-job-btn">
                <Plus className="h-4 w-4 mr-2" />
                Create Job
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl" data-testid="create-job-dialog">
              <DialogHeader>
                <DialogTitle>Create New Job</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="title">Job Title</Label>
                  <Input
                    id="title"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    required
                    data-testid="job-title-input"
                  />
                </div>
                <div>
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={4}
                    required
                    data-testid="job-description-input"
                  />
                </div>
                <div>
                  <Label htmlFor="skills">Required Skills (comma-separated)</Label>
                  <Input
                    id="skills"
                    value={formData.required_skills}
                    onChange={(e) => setFormData({ ...formData, required_skills: e.target.value })}
                    placeholder="React, Node.js, MongoDB"
                    required
                    data-testid="job-skills-input"
                  />
                </div>
                <div>
                  <Label htmlFor="experience">Experience Required (years)</Label>
                  <Input
                    id="experience"
                    type="number"
                    value={formData.experience_required}
                    onChange={(e) => setFormData({ ...formData, experience_required: parseInt(e.target.value) })}
                    min="0"
                    required
                    data-testid="job-experience-input"
                  />
                </div>
                <Button type="submit" className="w-full" data-testid="submit-job-btn">
                  Create Job
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {jobs.map((job) => (
            <Card
              key={job.id}
              className="cursor-pointer hover:shadow-lg transition-shadow"
              onClick={() => navigate(`/candidates/${job.id}`)}
              data-testid={`job-card-${job.id}`}
            >
              <CardHeader>
                <CardTitle className="text-xl" data-testid={`job-title-${job.id}`}>{job.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4 line-clamp-3" data-testid={`job-description-${job.id}`}>
                  {job.description}
                </p>
                <div className="space-y-2">
                  <div className="text-sm">
                    <span className="font-medium">Experience:</span> {job.experience_required} years
                  </div>
                  <div>
                    <div className="text-sm font-medium mb-2">Required Skills:</div>
                    <div className="flex flex-wrap gap-2">
                      {job.required_skills.map((skill, idx) => (
                        <span
                          key={idx}
                          className="text-xs px-2 py-1 bg-slate-100 text-slate-700"
                          data-testid={`skill-${job.id}-${idx}`}
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                <Button className="w-full mt-4" variant="outline" data-testid={`view-candidates-${job.id}`}>
                  View Candidates
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
        {jobs.length === 0 && (
          <div className="text-center py-12" data-testid="no-jobs-message">
            <p className="text-muted-foreground mb-4">No jobs created yet</p>
            <Button onClick={() => setShowDialog(true)} data-testid="create-first-job-btn">
              <Plus className="h-4 w-4 mr-2" />
              Create Your First Job
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
