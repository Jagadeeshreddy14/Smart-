from typing import List, Dict, Any

def calculate_match_score(candidate_skills: List[str], required_skills: List[str]) -> float:
    if not required_skills:
        return 0.0
    
    candidate_skills_lower = [skill.lower().strip() for skill in candidate_skills]
    required_skills_lower = [skill.lower().strip() for skill in required_skills]
    
    matched = 0
    for req_skill in required_skills_lower:
        for cand_skill in candidate_skills_lower:
            if req_skill in cand_skill or cand_skill in req_skill:
                matched += 1
                break
    
    score = matched / len(required_skills)
    return round(score, 2)

def generate_recommendations(candidate_skills: List[str], jobs: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    recommendations = []
    
    for job in jobs:
        match_score = calculate_match_score(candidate_skills, job.get("required_skills", []))
        if match_score > 0:
            recommendations.append({
                **job,
                "match_score": match_score
            })
    
    recommendations.sort(key=lambda x: x["match_score"], reverse=True)
    return recommendations