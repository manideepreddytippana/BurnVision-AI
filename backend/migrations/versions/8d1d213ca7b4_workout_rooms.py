"""Add live workout challenges, participants, and alert room links."""

from alembic import op
import sqlalchemy as sa

revision = '8d1d213ca7b4'
down_revision = '665902cf6c80'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'room_challenges',
        sa.Column('room_id', sa.Integer(), sa.ForeignKey('rooms.id'), primary_key=True),
        sa.Column('exercise', sa.String(32), nullable=False),
        sa.Column('status', sa.String(16), nullable=False),
        sa.Column('lobby_expires_at', sa.DateTime(), nullable=False),
        sa.Column('starts_at', sa.DateTime()),
        sa.Column('ends_at', sa.DateTime()),
        sa.Column('finished_at', sa.DateTime()),
        sa.Column('winner_id', sa.Integer(), sa.ForeignKey('users.id')),
        sa.Column('revision', sa.Integer(), nullable=False),
    )
    op.create_index('ix_room_challenges_lobby_expiry', 'room_challenges', ['status', 'lobby_expires_at'])
    op.create_index('ix_room_challenges_end', 'room_challenges', ['status', 'ends_at'])
    op.create_table(
        'room_participants',
        sa.Column('room_id', sa.Integer(), sa.ForeignKey('room_challenges.room_id'), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id'), primary_key=True),
        sa.Column('video_identity', sa.String(32), nullable=False),
        sa.Column('weight_kg', sa.Float(), nullable=False),
        sa.Column('joined_at', sa.DateTime(), nullable=False),
        sa.Column('reps', sa.Integer(), nullable=False),
        sa.Column('score_milli_kcal', sa.Integer(), nullable=False),
        sa.Column('last_scored_at', sa.DateTime()),
    )
    op.create_index('ix_room_participants_user_id', 'room_participants', ['user_id'])
    op.create_table(
        'room_push_subscriptions',
        sa.Column('endpoint_hash', sa.String(64), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('endpoint', sa.Text(), nullable=False),
        sa.Column('p256dh', sa.String(88), nullable=False),
        sa.Column('auth', sa.String(24), nullable=False),
    )
    op.create_index('ix_room_push_subscriptions_user_id', 'room_push_subscriptions', ['user_id'])
    with op.batch_alter_table('alerts') as alerts:
        alerts.add_column(sa.Column('room_id', sa.Integer()))
        alerts.create_foreign_key('fk_alerts_room', 'rooms', ['room_id'], ['id'], ondelete='SET NULL')
        alerts.create_index('ix_alerts_room_id', ['room_id'])


def downgrade():
    with op.batch_alter_table('alerts') as alerts:
        alerts.drop_constraint('fk_alerts_room', type_='foreignkey')
        alerts.drop_index('ix_alerts_room_id')
        alerts.drop_column('room_id')
    op.drop_table('room_push_subscriptions')
    op.drop_table('room_participants')
    op.drop_table('room_challenges')
