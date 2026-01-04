def calculate_cheating_probability(tab_switches: int, face_detection_violations: int) -> float:
    tab_switch_weight = 0.6
    face_detection_weight = 0.4
    
    tab_switch_score = min(tab_switches / 10, 1.0)
    face_detection_score = min(face_detection_violations / 5, 1.0)
    
    probability = (tab_switch_score * tab_switch_weight) + (face_detection_score * face_detection_weight)
    
    return round(probability, 2)