import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { CheckCircle, XCircle, AlertTriangle } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function TestResults({ user }) {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [results, setResults] = useState(null);

  useEffect(() => {
    fetchResults();
  }, []);

  const fetchResults = async () => {
    const token = localStorage.getItem("token");
    try {
      const response = await axios.get(`${API}/test-sessions/${sessionId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setResults(response.data);
    } catch (error) {
      console.error("Failed to load results");
    }
  };

  if (!results) {
    return <div className="min-h-screen flex items-center justify-center">Loading results...</div>;
  }

  const passed = results.score >= results.passing_score;
  const cheatingRisk = results.cheating_probability > 0.5 ? "High" : results.cheating_probability > 0.3 ? "Medium" : "Low";

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-6" data-testid="test-results-page">
      <div className="max-w-4xl mx-auto">
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="text-center">
              <div className="flex flex-col items-center gap-4">
                {passed ? (
                  <CheckCircle className="h-16 w-16 text-success" data-testid="pass-icon" />
                ) : (
                  <XCircle className="h-16 w-16 text-destructive" data-testid="fail-icon" />
                )}
                <h1 className="text-3xl font-heading font-bold">
                  {passed ? "Congratulations!" : "Test Completed"}
                </h1>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
              <div data-testid="score-display">
                <div className="text-4xl font-heading font-bold mb-2">{results.score}%</div>
                <div className="text-sm text-muted-foreground">Your Score</div>
              </div>
              <div data-testid="passing-score-display">
                <div className="text-4xl font-heading font-bold mb-2">{results.passing_score}%</div>
                <div className="text-sm text-muted-foreground">Passing Score</div>
              </div>
              <div data-testid="cheating-risk-display">
                <div className={`text-4xl font-heading font-bold mb-2 ${
                  cheatingRisk === "High" ? "text-destructive" : cheatingRisk === "Medium" ? "text-warning" : "text-success"
                }`}>
                  {cheatingRisk}
                </div>
                <div className="text-sm text-muted-foreground">Cheating Risk</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {results.cheating_probability > 0.3 && (
          <Card className="mb-8 border-warning" data-testid="cheating-warning">
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                <AlertTriangle className="h-6 w-6 text-warning flex-shrink-0 mt-1" />
                <div>
                  <h3 className="font-heading font-semibold mb-2">Monitoring Alert</h3>
                  <p className="text-sm text-muted-foreground">
                    Our anti-cheat system detected {results.tab_switches} tab switches and {results.face_detection_logs?.length || 0} face detection violations during your test.
                    This may affect your application status.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="text-center">
          <Button onClick={() => navigate("/candidate")} data-testid="back-to-dashboard-btn">
            Back to Dashboard
          </Button>
        </div>
      </div>
    </div>
  );
}
