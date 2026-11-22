"""Every point a fan has earned, in one place, so all rankings and totals add up the same way.

Points come from three sources: challenge answers, daily tasks (Today on the home page) and
scored predictions. A prediction counts once its game has a result.
"""

# One row per fan with points: (fan_id, total_points). Join it with LEFT JOIN ... USING (fan_id).
FAN_POINTS = """
    SELECT fan_id, SUM(points) AS total_points FROM (
        SELECT fan_id, points FROM answers
        UNION ALL SELECT fan_id, points FROM daily_tasks
        UNION ALL SELECT fan_id, points FROM predictions WHERE points IS NOT NULL
    ) earned
    GROUP BY fan_id
"""
