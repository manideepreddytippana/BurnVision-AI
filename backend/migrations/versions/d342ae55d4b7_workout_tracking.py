"""Store tracked workout intervals and version room scoring."""

from alembic import op
import sqlalchemy as sa

revision = 'd342ae55d4b7'
down_revision = '8d1d213ca7b4'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('live_workout_sessions') as table:
        table.add_column(sa.Column('client_session_id', sa.String(36)))
        table.add_column(sa.Column('tracking', sa.JSON()))
        table.create_unique_constraint('uq_live_session_client_id', ['user_id', 'client_session_id'])
    op.add_column('room_challenges', sa.Column('tracking_version', sa.Integer(), nullable=False, server_default='1'))
    op.add_column('room_challenges', sa.Column('goal_type', sa.String(16), nullable=False, server_default='calories'))
    op.add_column('room_challenges', sa.Column('goal_target', sa.Integer()))
    op.add_column('room_participants', sa.Column('active_ms', sa.Integer(), nullable=False, server_default='0'))


def downgrade():
    op.drop_column('room_participants', 'active_ms')
    op.drop_column('room_challenges', 'goal_target')
    op.drop_column('room_challenges', 'goal_type')
    op.drop_column('room_challenges', 'tracking_version')
    with op.batch_alter_table('live_workout_sessions') as table:
        table.drop_constraint('uq_live_session_client_id', type_='unique')
        table.drop_column('tracking')
        table.drop_column('client_session_id')
