from marshmallow import Schema, fields, validate
from app.services.workout_energy import EXERCISE_GROSS_MET, FORM_CUES, MAX_WORKOUT_MS, TRACKING_VERSION

class StartWorkoutSchema(Schema):
    room_id = fields.Integer()
    environment = fields.String(
        validate=validate.OneOf(['indoor', 'outdoor']),
        load_default='indoor'
    )
    exercise_type = fields.String(validate=validate.Length(max=50))
    weather = fields.String(validate=validate.Length(max=50))
    fatigue_score = fields.Float(
        validate=validate.Range(min=0, max=10),
        load_default=0
    )
    weight = fields.Float(validate=validate.Range(min=20, max=500))


class EndWorkoutSchema(Schema):
    total_calories = fields.Float(validate=validate.Range(min=0, max=50000), load_default=0)
    form_quality_score = fields.Float(validate=validate.Range(min=0, max=100))
    context_factors = fields.Dict()

class PostureRangeSchema(Schema):
    pass_count = fields.Integer(data_key='pass', required=True, strict=True, validate=validate.Range(min=0, max=10000))
    fail = fields.Integer(required=True, strict=True, validate=validate.Range(min=0, max=10000))
    unknown = fields.Integer(required=True, strict=True, validate=validate.Range(min=0, max=10000))


class PostureAlignmentSchema(Schema):
    pass_ms = fields.Integer(required=True, strict=True, validate=validate.Range(min=0, max=MAX_WORKOUT_MS))
    fail_ms = fields.Integer(required=True, strict=True, validate=validate.Range(min=0, max=MAX_WORKOUT_MS))
    unknown_ms = fields.Integer(required=True, strict=True, validate=validate.Range(min=0, max=MAX_WORKOUT_MS))
    issues = fields.Integer(required=True, strict=True, validate=validate.Range(min=0, max=10000))


class PostureAssessmentSchema(Schema):
    version = fields.Integer(required=True, strict=True, validate=validate.OneOf([1, 2]))
    ranges = fields.Dict(
        keys=fields.String(validate=validate.OneOf(['squat_range', 'pushup_range', 'lunge_range', 'jumping_jack_range', 'high_knee_range', 'burpee_range', 'situp_range', 'leg_raise_range', 'bicycle_crunch_range'])),
        values=fields.Nested(PostureRangeSchema), required=True,
    )
    alignment = fields.Dict(
        keys=fields.String(validate=validate.OneOf(['pushup_alignment', 'plank_alignment', 'lunge_control', 'jumping_jack_coordination', 'high_knee_control', 'burpee_alignment', 'situp_support', 'leg_raise_extension'])),
        values=fields.Nested(PostureAlignmentSchema), required=True,
    )


class WorkoutTrackingSchema(Schema):
    version = fields.Integer(required=True, strict=True, validate=validate.Equal(TRACKING_VERSION))
    session_id = fields.UUID(required=True)
    elapsed_ms = fields.Integer(required=True, strict=True, validate=validate.Range(min=0, max=MAX_WORKOUT_MS))
    active_ms = fields.Dict(
        keys=fields.String(validate=validate.OneOf(EXERCISE_GROSS_MET)),
        values=fields.Integer(strict=True, validate=validate.Range(min=0, max=MAX_WORKOUT_MS)),
        required=True,
    )
    untracked_ms = fields.Integer(strict=True, validate=validate.Range(min=0, max=MAX_WORKOUT_MS), load_default=0)
    partial_reps = fields.Integer(strict=True, validate=validate.Range(min=0, max=10000), load_default=0)
    form_observed_ms = fields.Integer(strict=True, validate=validate.Range(min=0, max=MAX_WORKOUT_MS), load_default=0)
    aligned_ms = fields.Integer(strict=True, validate=validate.Range(min=0, max=MAX_WORKOUT_MS))
    cue_counts = fields.Dict(
        keys=fields.String(validate=validate.OneOf(FORM_CUES)),
        values=fields.Integer(strict=True, validate=validate.Range(min=0, max=10000)),
        load_default=dict,
    )
    posture = fields.Nested(PostureAssessmentSchema)


class SaveLiveSessionSchema(Schema):
    start_time = fields.String()
    weight = fields.Float(validate=validate.Range(min=20, max=500))
    active_minutes = fields.Float(validate=validate.Range(min=0, max=1440), load_default=0)
    tracking = fields.Nested(WorkoutTrackingSchema)

    squat_reps = fields.Integer(validate=validate.Range(min=0, max=10000), load_default=0)
    pushup_reps = fields.Integer(validate=validate.Range(min=0, max=10000), load_default=0)
    lunge_reps = fields.Integer(validate=validate.Range(min=0, max=10000), load_default=0)
    jumping_jack_reps = fields.Integer(validate=validate.Range(min=0, max=10000), load_default=0)
    high_knee_reps = fields.Integer(validate=validate.Range(min=0, max=10000), load_default=0)
    burpee_reps = fields.Integer(validate=validate.Range(min=0, max=10000), load_default=0)
    plank_seconds = fields.Float(validate=validate.Range(min=0, max=36000), load_default=0)
    situp_reps = fields.Integer(validate=validate.Range(min=0, max=10000), load_default=0)
    leg_raise_reps = fields.Integer(validate=validate.Range(min=0, max=10000), load_default=0)
    bicycle_crunch_reps = fields.Integer(validate=validate.Range(min=0, max=10000), load_default=0)

    squat_calories = fields.Float(validate=validate.Range(min=0, max=50000), load_default=0)
    pushup_calories = fields.Float(validate=validate.Range(min=0, max=50000), load_default=0)
    lunge_calories = fields.Float(validate=validate.Range(min=0, max=50000), load_default=0)
    jumping_jack_calories = fields.Float(validate=validate.Range(min=0, max=50000), load_default=0)
    high_knee_calories = fields.Float(validate=validate.Range(min=0, max=50000), load_default=0)
    burpee_calories = fields.Float(validate=validate.Range(min=0, max=50000), load_default=0)
    plank_calories = fields.Float(validate=validate.Range(min=0, max=50000), load_default=0)
    situp_calories = fields.Float(validate=validate.Range(min=0, max=50000), load_default=0)
    leg_raise_calories = fields.Float(validate=validate.Range(min=0, max=50000), load_default=0)
    bicycle_crunch_calories = fields.Float(validate=validate.Range(min=0, max=50000), load_default=0)
    total_calories = fields.Float(validate=validate.Range(min=0, max=50000), load_default=0)

    form_score = fields.Float(validate=validate.Range(min=0, max=100), load_default=0)
    consistency = fields.Float(validate=validate.Range(min=0, max=100), load_default=0)
    cadence = fields.Float(validate=validate.Range(min=0, max=300), load_default=0)

class MotionFrameSchema(Schema):
    frame_number = fields.Integer(validate=validate.Range(min=0))
    landmarks = fields.Dict()
    joint_angles = fields.Dict()
    velocity = fields.Float(validate=validate.Range(min=0))
