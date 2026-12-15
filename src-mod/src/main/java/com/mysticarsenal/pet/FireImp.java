package com.mysticarsenal.pet;

import com.mysticarsenal.ModItems;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.ai.attributes.AttributeSupplier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.monster.Vex;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.SmallFireball;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.EnumSet;
import java.util.UUID;

/** Hoa Linh: tieu yeu lua bay theo chu, ban cau lua va chem ke dich. */
public class FireImp extends Vex implements ElementPet {
    @Nullable
    private UUID ownerId;
    private int shootCd, meleeCd;

    public FireImp(EntityType<? extends FireImp> type, Level level) {
        super(type, level);
        this.setPersistenceRequired();
        this.xpReward = 0;
    }

    public static AttributeSupplier.Builder createAttributes() {
        return Vex.createAttributes().add(Attributes.MAX_HEALTH, 40).add(Attributes.ATTACK_DAMAGE, 7).add(Attributes.FOLLOW_RANGE, 32);
    }

    @Override
    protected void registerGoals() {
        super.registerGoals();
        this.goalSelector.removeAllGoals(g -> true);
        this.targetSelector.removeAllGoals(g -> true);
        this.goalSelector.addGoal(1, new ImpGoal());
        this.targetSelector.addGoal(1, new PetLogic.TargetGoal(this));
    }

    class ImpGoal extends Goal {
        ImpGoal() {
            this.setFlags(EnumSet.of(Flag.MOVE, Flag.LOOK));
        }

        @Override
        public boolean canUse() {
            return PetLogic.owner(FireImp.this) != null;
        }

        @Override
        public boolean requiresUpdateEveryTick() {
            return true;
        }

        @Override
        public void tick() {
            Player o = PetLogic.owner(FireImp.this);
            if (o == null) return;
            LivingEntity t = getTarget();
            if (t != null && t.isAlive()) {
                double d = distanceToSqr(t);
                getLookControl().setLookAt(t, 30, 30);
                setIsCharging(d < 9);
                Vec3 want = d > 25 ? t.getEyePosition() : t.position().add(0, t.getBbHeight() + 1.2, 0);
                getMoveControl().setWantedPosition(want.x, want.y, want.z, 1.0);
                if (--shootCd <= 0 && d < 20 * 20) {
                    shootCd = 30;
                    Vec3 dir = t.getBoundingBox().getCenter().subtract(getEyePosition());
                    SmallFireball ball = new SmallFireball(level(), FireImp.this, dir.x, dir.y, dir.z);
                    ball.setPos(getX(), getEyeY(), getZ());
                    level().addFreshEntity(ball);
                }
                if (--meleeCd <= 0 && d < 6) {
                    meleeCd = 20;
                    doHurtTarget(t);
                    t.setSecondsOnFire(3);
                }
            } else {
                setIsCharging(false);
                double a = tickCount * 0.05;
                Vec3 want = o.position().add(Math.cos(a) * 1.6, 2.2, Math.sin(a) * 1.6);
                if (distanceToSqr(o) > 24 * 24) teleportTo(want.x, want.y, want.z);
                getMoveControl().setWantedPosition(want.x, want.y, want.z, 0.8);
                getLookControl().setLookAt(o, 10, 10);
            }
        }
    }

    @Override
    public void tick() {
        super.tick();
        if (level().isClientSide && random.nextInt(3) == 0) {
            level().addParticle(ParticleTypes.FLAME, getRandomX(0.4), getRandomY(), getRandomZ(0.4), 0, 0.02, 0);
        }
    }

    @Override
    public boolean hurt(DamageSource source, float amount) {
        return !PetLogic.fromOwner(this, source) && super.hurt(source, amount);
    }

    @Override
    public boolean isAlliedTo(Entity other) {
        return (ownerId != null && other.getUUID().equals(ownerId)) || super.isAlliedTo(other);
    }

    @Override
    protected void dropCustomDeathLoot(DamageSource source, int looting, boolean recentlyHit) {
        PetLogic.dropStone(this, ModItems.FIRE_IMP_STONE.get());
    }

    @Override
    public boolean removeWhenFarAway(double d) {
        return false;
    }

    @Override
    protected boolean shouldDespawnInPeaceful() {
        return false;
    }

    @Nullable
    @Override
    public UUID getOwnerId() {
        return ownerId;
    }

    @Override
    public void setOwnerId(@Nullable UUID id) {
        this.ownerId = id;
    }

    @Override
    public void addAdditionalSaveData(CompoundTag tag) {
        super.addAdditionalSaveData(tag);
        PetLogic.save(this, tag);
    }

    @Override
    public void readAdditionalSaveData(CompoundTag tag) {
        super.readAdditionalSaveData(tag);
        PetLogic.load(this, tag);
    }
}
