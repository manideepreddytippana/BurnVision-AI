from math import isfinite

# Adult Compendium conditioning categories: 02020, 02022, and 02024.
# High knees and leg raises use the corresponding intensity category as a proxy.
EXERCISE_GROSS_MET = {
    'squat': 3.8, 'pushup': 3.8, 'lunge': 3.8, 'jumping_jack': 7.5,
    'high_knee': 7.5, 'burpee': 7.5, 'plank': 2.8, 'situp': 3.8,
    'leg_raise': 2.8, 'bicycle_crunch': 2.8,
}
FORM_CUES = {
    'lunge_range': 'Practise your selected lunge range and standing return.',
    'jumping_jack_range': 'Practise opening your feet and raising both hands before returning.',
    'high_knee_range': 'Practise your selected knee height before lowering.',
    'burpee_range': 'Practise crouching, extending into a supported plank, then returning to standing.',
    'situp_range': 'Practise your selected torso lift and controlled return.',
    'leg_raise_range': 'Practise lifting through your selected range and lowering under control.',
    'bicycle_crunch_range': 'Practise a comfortable opposite elbow-to-knee projected reach.',
    'alternate_sides': 'Alternate sides between repetitions.',
    'raise_hips': 'Practise bringing your hips up into line with your shoulders and support point.',
    'lower_hips': 'Practise lowering your hips back into line with your shoulders and support point.',
    'raise_arms': 'Practise reaching both hands above your shoulders as you open the jack.',
    'steady_torso': 'Practise keeping your shoulders centered over your hips as you switch knees.',
    'straighten_legs': 'Practise keeping your knees softly extended during leg raises.',
    'squat_depth': 'Practise reaching your selected squat depth before returning to standing.',
    'pushup_depth': 'Practise reaching your selected pushup range before pressing back up.',
    'lunge_chest': 'Practise keeping your torso steady as you lower and rise into a lunge.',
    'situp_feet': 'Practise keeping your feet on the floor as you lift into a sit-up.',
    'bicycle_reach': 'Practise rotating toward the opposite knee during each bicycle crunch.',
}
TRACKING_VERSION = 2
MAX_WORKOUT_MS = 8 * 60 * 60 * 1000
ACTIVE_KCAL_PER_MET_KG_MS = 3.5 / 12_000_000


def estimate_active_kcal(exercise, weight_kg, active_ms):
    return (EXERCISE_GROSS_MET[exercise] - 1) * weight_kg * active_ms * ACTIVE_KCAL_PER_MET_KG_MS


def summarize_tracked_energy(weight_kg, durations):
    if weight_kg is None or not isfinite(weight_kg) or not 20 <= weight_kg <= 500:
        raise ValueError('Enter a valid workout weight in kilograms.')
    calories = {
        f'{exercise}_calories': estimate_active_kcal(exercise, weight_kg, active_ms)
        for exercise, active_ms in durations.items()
    }
    return {**calories, 'total_calories': sum(calories.values())}
