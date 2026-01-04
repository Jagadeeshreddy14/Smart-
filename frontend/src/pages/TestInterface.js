import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import { toast } from "sonner";
import Webcam from "react-webcam";
import * as faceapi from "face-api.js";
import { AlertTriangle, Camera } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function TestInterface({ user }) {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [assessment, setAssessment] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [timeLeft, setTimeLeft] = useState(0);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [faceDetected, setFaceDetected] = useState(true);
  const [showWarning, setShowWarning] = useState(false);
  const webcamRef = useRef(null);
  const faceDetectionInterval = useRef(null);
  const noFaceTimer = useRef(null);

  useEffect(() => {
    fetchAssessment();
    loadFaceDetectionModels();
    setupTabSwitchDetection();
    return () => {
      if (faceDetectionInterval.current) clearInterval(faceDetectionInterval.current);
      if (noFaceTimer.current) clearTimeout(noFaceTimer.current);
    };
  }, []);

  const fetchAssessment = async () => {
    const token = localStorage.getItem("token");
    try {
      const response = await axios.get(`${API}/test-sessions/${sessionId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAssessment(response.data.assessment);
      setTimeLeft(response.data.assessment.duration_minutes * 60);
      setAnswers(new Array(response.data.assessment.questions.length).fill(null));
    } catch (error) {
      toast.error("Failed to load assessment");
      navigate("/candidate");
    }
  };

  const loadFaceDetectionModels = async () => {
    try {
      await faceapi.nets.tinyFaceDetector.loadFromUri("/models");
      startFaceDetection();
    } catch (error) {
      console.error("Face detection models failed to load:", error);
    }
  };

  const startFaceDetection = () => {
    faceDetectionInterval.current = setInterval(async () => {
      if (webcamRef.current && webcamRef.current.video.readyState === 4) {
        const detections = await faceapi.detectAllFaces(
          webcamRef.current.video,
          new faceapi.TinyFaceDetectorOptions()
        );

        if (detections.length === 0) {
          setFaceDetected(false);
          if (!noFaceTimer.current) {
            noFaceTimer.current = setTimeout(() => {
              logEvent("face_not_detected", { duration: 10 });
              toast.warning("Face not detected for 10 seconds!");
            }, 10000);
          }
        } else {
          setFaceDetected(true);
          if (noFaceTimer.current) {
            clearTimeout(noFaceTimer.current);
            noFaceTimer.current = null;
          }
        }
      }
    }, 1000);
  };

  const setupTabSwitchDetection = () => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        const newCount = tabSwitches + 1;
        setTabSwitches(newCount);
        logEvent("tab_switch", { count: newCount });
        
        if (newCount >= 3) {
          setShowWarning(true);
          toast.error("Warning: Multiple tab switches detected!");
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  };

  const logEvent = async (eventType, data) => {
    const token = localStorage.getItem("token");
    try {
      await axios.post(
        `${API}/test-sessions/log-event`,
        {
          session_id: sessionId,
          event_type: eventType,
          data: data
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch (error) {
      console.error("Failed to log event:", error);
    }
  };

  useEffect(() => {
    if (timeLeft > 0) {
      const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
      return () => clearTimeout(timer);
    } else if (timeLeft === 0 && assessment) {
      handleSubmit();
    }
  }, [timeLeft]);

  const handleAnswerChange = (answer) => {
    const newAnswers = [...answers];
    newAnswers[currentQuestion] = { question_id: currentQuestion, answer };
    setAnswers(newAnswers);
  };

  const handleSubmit = async () => {
    const token = localStorage.getItem("token");
    try {
      await axios.post(
        `${API}/test-sessions/submit`,
        { session_id: sessionId, answers },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      navigate(`/test-results/${sessionId}`);
    } catch (error) {
      toast.error("Failed to submit test");
    }
  };

  if (!assessment) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  const question = assessment.questions[currentQuestion];
  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;

  return (
    <div className="min-h-screen bg-slate-50" data-testid="test-interface">
      {showWarning && (
        <div className="fixed inset-0 bg-destructive/90 z-50 flex items-center justify-center" data-testid="tab-switch-warning">
          <div className="bg-white p-8 max-w-md text-center border-4 border-destructive">
            <AlertTriangle className="h-16 w-16 text-destructive mx-auto mb-4" />
            <h2 className="text-2xl font-heading font-bold mb-2">Warning: Suspicious Activity</h2>
            <p className="text-muted-foreground mb-4">
              You have switched tabs {tabSwitches} times. This activity is being logged.
            </p>
            <Button onClick={() => setShowWarning(false)} data-testid="close-warning-btn">
              I Understand
            </Button>
          </div>
        </div>
      )}

      <div className="fixed top-0 left-0 right-0 bg-white border-b border-slate-200 px-6 py-4 z-40">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <h1 className="text-xl font-heading font-bold" data-testid="test-title">{assessment.title}</h1>
          <div className="flex items-center gap-6">
            <div className={`text-lg font-code font-bold ${timeLeft < 300 ? 'text-destructive' : ''}`} data-testid="timer">
              {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
            </div>
            <div className="text-sm text-muted-foreground" data-testid="question-counter">
              Question {currentQuestion + 1} of {assessment.questions.length}
            </div>
          </div>
        </div>
      </div>

      <div className="pt-24 pb-8 px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2">
            <Card data-testid="question-card">
              <CardContent className="p-8">
                <h2 className="text-2xl font-heading font-bold mb-6" data-testid="question-text">
                  {question.question}
                </h2>

                <div className="space-y-3">
                  {question.options?.map((option, index) => (
                    <label
                      key={index}
                      className="flex items-center p-4 border border-slate-200 cursor-pointer hover:bg-slate-50 transition-colors"
                      data-testid={`option-${index}`}
                    >
                      <input
                        type="radio"
                        name="answer"
                        value={option}
                        checked={answers[currentQuestion]?.answer === option}
                        onChange={() => handleAnswerChange(option)}
                        className="mr-3"
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>

                <div className="flex justify-between mt-8">
                  <Button
                    variant="outline"
                    onClick={() => setCurrentQuestion(Math.max(0, currentQuestion - 1))}
                    disabled={currentQuestion === 0}
                    data-testid="prev-btn"
                  >
                    Previous
                  </Button>
                  {currentQuestion < assessment.questions.length - 1 ? (
                    <Button
                      onClick={() => setCurrentQuestion(currentQuestion + 1)}
                      data-testid="next-btn"
                    >
                      Next
                    </Button>
                  ) : (
                    <Button onClick={handleSubmit} data-testid="submit-btn">
                      Submit Test
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card data-testid="webcam-card">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Camera className="h-4 w-4" />
                  <h3 className="font-heading font-semibold">Face Monitoring</h3>
                </div>
                <div className="relative">
                  <Webcam
                    ref={webcamRef}
                    audio={false}
                    screenshotFormat="image/jpeg"
                    className="w-full border border-slate-200"
                    data-testid="webcam-feed"
                  />
                  {!faceDetected && (
                    <div className="absolute inset-0 bg-destructive/20 flex items-center justify-center">
                      <p className="text-destructive font-medium" data-testid="face-warning">Face Not Detected</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card data-testid="monitoring-card">
              <CardContent className="p-4">
                <h3 className="font-heading font-semibold mb-3">Monitoring Status</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Tab Switches:</span>
                    <span className={tabSwitches >= 3 ? 'text-destructive font-medium' : ''} data-testid="tab-switch-count">
                      {tabSwitches}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Face Detection:</span>
                    <span className={faceDetected ? 'text-success' : 'text-destructive'} data-testid="face-status">
                      {faceDetected ? 'Active' : 'Not Detected'}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
