package com.mysticarsenal.boss;

import com.mysticarsenal.ModItems;
import com.mysticarsenal.entity.MeteorEntity;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerBossEvent;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.BossEvent;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.ai.attributes.AttributeSupplier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.ai.goal.LookAtPlayerGoal;
import net.minecraft.world.entity.ai.goal.WaterAvoidingRandomStrollGoal;
import net.minecraft.world.entity.ai.goal.target.HurtByTargetGoal;
import net.minecraft.world.entity.ai.goal.target.NearestAttackableTargetGoal;
import net.minecraft.world.entity.monster.Blaze;
import net.minecraft.world.entity.monster.Monster;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.SmallFireball;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;

import java.util.EnumSet;

/** Hoa Vuong: blaze khong lo. Cau lua, vong lua no, va mua thien thach khi con duoi nua mau. */
public class FireBoss extends Blaze implements MysticBoss {
    private final ServerBossEvent bossEvent = new ServerBossEvent(Component.translatable("entity.mysticarsenal.fire_boss"),
            BossEvent.BossBarColor.RED, BossEvent.BossBarOverlay.NOTCHED_10);
    private int volleyCd = 40, novaCd = 120, novaCharge, meteorCd = 60, meleeCd;

    public FireBoss(EntityType<? extends FireBoss> type, Level level) {
        super(type, level);
        this.xpReward = 500;
        this.setPersistenceRequired();
        this.bossEvent.setDarkenScreen(true);
    }

    public static AttributeSupplier.Builder createAttributes() {
        return Monster.createMonsterAttributes().add(Attributes.MAX_HEALTH, 450).add(Attributes.ATTACK_DAMAGE, 14)
                .add(Attributes.MOVEMENT_SPEED, 0.3).add(Attributes.FOLLOW_RANGE, 48).add(Attributes.ARMOR, 10)
                .add(Attributes.KNOCKBACK_RESISTANCE, 1.0);
    }

    @Override
    protected void registerGoals() {
        this.goalSelector.addGoal(2, new FireBossGoal());
        this.goalSelector.addGoal(7, new WaterAvoidingRandomStrollGoal(this, 1.0, 0.0F));
        this.goalSelector.addGoal(8, new LookAtPlayerGoal(this, Player.class, 16.0F));
        this.targetSelector.addGoal(1, new HurtByTargetGoal(this));
        this.targetSelector.addGoal(2, new NearestAttackableTargetGoal<>(this, Player.class, false));
    }

    private boolean enraged() {
        return this.getHealth() < this.getMaxHealth() / 2;
    }

    private void abilities(LivingEntity t) {
        ServerLevel level = (ServerLevel) this.level();
        boolean rage = enraged();
        if (--volleyCd <= 0) {
            volleyCd = rage ? 22 : 34;
            int n = rage ? 5 : 3;
            for (int i = 0; i < n; i++) {
                double dx = t.getX() - this.getX(), dy = t.getY(0.5) - this.getY(0.5), dz = t.getZ() - this.getZ();
                double spread = Math.sqrt(Math.sqrt(this.distanceToSqr(t))) * 0.35;
                SmallFireball ball = new SmallFireball(level, this, dx + this.random.triangle(0, spread * 2),
                        dy, dz + this.random.triangle(0, spread * 2));
                ball.setPos(ball.getX(), this.getY(0.5) + 0.5, ball.getZ());
                level.addFreshEntity(ball);
            }
            level.playSound(null, this.blockPosition(), SoundEvents.BLAZE_SHOOT, SoundSource.HOSTILE, 1.5F, 0.6F);
        }
        if (--novaCd <= 0 && novaCharge == 0) {
            novaCd = rage ? 110 : 150;
            novaCharge = 25;
            level.playSound(null, this.blockPosition(), SoundEvents.BLAZE_AMBIENT, SoundSource.HOSTILE, 2.0F, 0.4F);
        }
        if (novaCharge > 0) {
            level.sendParticles(ParticleTypes.FLAME, this.getX(), this.getY(0.5), this.getZ(), 8, 2.5, 1.5, 2.5, -0.15);
            if (--novaCharge == 0) nova(level);
        }
        if (rage && --meteorCd <= 0) {
            meteorCd = 200;
            for (int i = 0; i < 8; i++) {
                Vec3 land = t.position().add(this.random.triangle(0, 6), 0, this.random.triangle(0, 6));
                Vec3 start = land.add(this.random.triangle(0, 5), 20 + i * 2.5, this.random.triangle(0, 5));
                MeteorEntity m = new MeteorEntity(level, this);
                m.setPos(start);
                m.setDeltaMovement(land.subtract(start).normalize().scale(1.4));
                level.addFreshEntity(m);
            }
            level.playSound(null, this.blockPosition(), SoundEvents.ENDER_DRAGON_GROWL, SoundSource.HOSTILE, 1.5F, 1.5F);
        }
    }

    private void nova(ServerLevel level) {
        Vec3 c = this.position();
        for (LivingEntity e : level.getEntitiesOfClass(LivingEntity.class, this.getBoundingBox().inflate(7.5),
                e -> e != this && e.isAlive() && e.distanceToSqr(this) < 7.5 * 7.5)) {
            e.hurt(this.damageSources().mobAttack(this), 14.0F);
            e.setSecondsOnFire(6);
            Vec3 away = e.position().subtract(c).multiply(1, 0, 1).normalize();
            e.setDeltaMovement(away.x * 1.3, 0.6, away.z * 1.3);
            e.hurtMarked = true;
        }
        for (double r = 1; r <= 7.5; r += 0.75) {
            int pts = (int) (r * 8);
            for (int i = 0; i < pts; i++) {
                double a = Math.PI * 2 * i / pts;
                level.sendParticles(ParticleTypes.FLAME, c.x + Math.cos(a) * r, c.y + 0.3, c.z + Math.sin(a) * r, 1, 0, 0.05, 0, 0.02);
            }
        }
        level.sendParticles(ParticleTypes.LAVA, c.x, c.y + 1, c.z, 30, 3, 0.5, 3, 0);
        level.playSound(null, this.blockPosition(), SoundEvents.GENERIC_EXPLODE, SoundSource.HOSTILE, 2.0F, 0.6F);
    }

    class FireBossGoal extends Goal {
        FireBossGoal() {
            this.setFlags(EnumSet.of(Goal.Flag.MOVE, Goal.Flag.LOOK));
        }

        @Override
        public boolean canUse() {
            LivingEntity t = getTarget();
            return t != null && t.isAlive() && canAttack(t);
        }

        @Override
        public boolean requiresUpdateEveryTick() {
            return true;
        }

        @Override
        public void tick() {
            LivingEntity t = getTarget();
            if (t == null) return;
            getLookControl().setLookAt(t, 30, 30);
            double d = distanceToSqr(t);
            if (d > 64) {
                getMoveControl().setWantedPosition(t.getX(), t.getY() + 2, t.getZ(), 1.0);
            } else if (d < 16) {
                Vec3 away = position().subtract(t.position()).normalize().scale(4);
                getMoveControl().setWantedPosition(getX() + away.x, getY(), getZ() + away.z, 1.0);
            }
            if (--meleeCd <= 0 && d < 9) {
                doHurtTarget(t);
                meleeCd = 20;
            }
            abilities(t);
        }
    }

    @Override
    protected void dropCustomDeathLoot(DamageSource source, int looting, boolean recentlyHit) {
        super.dropCustomDeathLoot(source, looting, recentlyHit);
        BossUtil.dropRewards(this, ModItems.INFERNO_GREATSWORD.get(), ModItems.INFERNO_CORE.get(), ModItems.FIRE_IMP_STONE.get());
    }

    @Override
    public boolean causeFallDamage(float dist, float mult, DamageSource source) {
        return false;
    }

    @Override
    protected void customServerAiStep() {
        super.customServerAiStep();
        this.bossEvent.setProgress(this.getHealth() / this.getMaxHealth());
    }

    @Override
    public void startSeenByPlayer(ServerPlayer player) {
        super.startSeenByPlayer(player);
        this.bossEvent.addPlayer(player);
    }

    @Override
    public void stopSeenByPlayer(ServerPlayer player) {
        super.stopSeenByPlayer(player);
        this.bossEvent.removePlayer(player);
    }

    @Override
    public boolean removeWhenFarAway(double dist) {
        return false;
    }

    @Override
    public boolean canChangeDimensions() {
        return false;
    }
}
