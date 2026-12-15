package com.mysticarsenal.entity;

import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.network.syncher.EntityDataAccessor;
import net.minecraft.network.syncher.EntityDataSerializers;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.monster.Enemy;
import net.minecraft.world.entity.projectile.Projectile;
import net.minecraft.world.entity.projectile.ProjectileUtil;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.EntityHitResult;
import net.minecraft.world.phys.Vec3;
import com.mysticarsenal.ModEntities;

import java.util.Comparator;

/** Linh hon bay ra tu Luoi Hai: bay vong ra ngoai roi tu dong duoi theo quai. Xuyen qua tuong. */
public class SoulWispEntity extends Projectile {
    private static final EntityDataAccessor<Integer> TARGET = SynchedEntityData.defineId(SoulWispEntity.class, EntityDataSerializers.INT);
    private static final float DAMAGE = 5.0F;
    private static final double SPEED = 0.85;
    private static final int LIFETIME = 140;

    public SoulWispEntity(EntityType<? extends SoulWispEntity> type, Level level) {
        super(type, level);
        this.noPhysics = true;
    }

    public SoulWispEntity(Level level, LivingEntity owner, LivingEntity target) {
        this(ModEntities.SOUL_WISP.get(), level);
        this.setOwner(owner);
        this.entityData.set(TARGET, target.getId());
    }

    @Override
    protected void defineSynchedData() {
        this.entityData.define(TARGET, -1);
    }

    @Override
    public void tick() {
        super.tick();
        if (this.tickCount > LIFETIME) {
            burst();
            this.discard();
            return;
        }
        Vec3 v = this.getDeltaMovement();
        Entity target = this.level().getEntity(this.entityData.get(TARGET));
        if (target == null || !target.isAlive()) {
            if (!this.level().isClientSide) retarget();
            v = v.scale(0.9);
        } else if (this.tickCount > 6) {
            Vec3 to = target.getBoundingBox().getCenter().subtract(this.position());
            Vec3 desired = to.normalize().scale(SPEED);
            v = v.scale(0.75).add(desired.scale(0.35));
            if (v.length() > SPEED) v = v.normalize().scale(SPEED);
        } else {
            v = v.scale(0.88);
        }
        this.setDeltaMovement(v);

        if (!this.level().isClientSide) {
            Vec3 from = this.position();
            EntityHitResult hit = ProjectileUtil.getEntityHitResult(this.level(), this, from, from.add(v),
                    this.getBoundingBox().expandTowards(v).inflate(0.6), this::canHitEntity);
            if (hit != null) {
                this.onHitEntity(hit);
                return;
            }
        }
        this.setPos(this.getX() + v.x, this.getY() + v.y, this.getZ() + v.z);

        if (this.level().isClientSide) {
            this.level().addParticle(ParticleTypes.SOUL_FIRE_FLAME, this.getX(), this.getY(), this.getZ(), 0, 0, 0);
            if (this.random.nextInt(4) == 0) {
                this.level().addParticle(ParticleTypes.SOUL, this.getX(), this.getY(), this.getZ(), 0, 0.02, 0);
            }
        }
    }

    private void retarget() {
        Entity owner = this.getOwner();
        this.level().getEntitiesOfClass(LivingEntity.class, this.getBoundingBox().inflate(16),
                        e -> owner instanceof net.minecraft.world.entity.player.Player pl ? com.mysticarsenal.awaken.Skills.isTarget(pl, e) : e.isAlive() && e != owner && e instanceof Enemy)
                .stream().min(Comparator.comparingDouble(e -> e.distanceToSqr(this)))
                .ifPresent(e -> this.entityData.set(TARGET, e.getId()));
    }

    @Override
    protected boolean canHitEntity(Entity entity) {
        return entity instanceof LivingEntity le && entity != this.getOwner() && entity.isAlive() && !entity.isSpectator()
                && !(this.getOwner() instanceof net.minecraft.world.entity.player.Player pl && !com.mysticarsenal.awaken.Skills.isTarget(pl, le));
    }

    @Override
    protected void onHitEntity(EntityHitResult result) {
        Entity target = result.getEntity();
        target.hurt(this.damageSources().indirectMagic(this, this.getOwner()), DAMAGE);
        burst();
        this.level().playSound(null, getX(), getY(), getZ(), SoundEvents.SOUL_ESCAPE, SoundSource.PLAYERS, 1.2F, 1.3F);
        this.discard();
    }

    private void burst() {
        if (this.level() instanceof ServerLevel server) {
            server.sendParticles(ParticleTypes.SOUL_FIRE_FLAME, getX(), getY(), getZ(), 14, 0.2, 0.2, 0.2, 0.06);
            server.sendParticles(ParticleTypes.SOUL, getX(), getY(), getZ(), 4, 0.2, 0.2, 0.2, 0.02);
        }
    }

    @Override
    public boolean isPickable() {
        return false;
    }

    @Override
    public boolean shouldRenderAtSqrDistance(double dist) {
        return dist < 64 * 64;
    }
}
