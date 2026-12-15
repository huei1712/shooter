package com.mysticarsenal.entity;

import com.mysticarsenal.ModEntities;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.TamableAnimal;
import net.minecraft.world.entity.decoration.ArmorStand;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.ItemSupplier;
import net.minecraft.world.entity.projectile.Projectile;
import net.minecraft.world.entity.projectile.ProjectileUtil;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

/** Thien thach cua Quyen Truong Sao Bang. Roi thang, cham dat thi no (khong pha khoi). */
public class MeteorEntity extends Projectile implements ItemSupplier {
    private float damage = 18.0F;
    private double radius = 4.2;
    private boolean big;

    /** Sao choi khong lo (chieu thuc tinh cua Quyen Truong). */
    public void setBig() {
        this.big = true;
        this.damage = 45.0F;
        this.radius = 8.0;
    }

    public MeteorEntity(EntityType<? extends MeteorEntity> type, Level level) {
        super(type, level);
    }

    public MeteorEntity(Level level, LivingEntity owner) {
        this(ModEntities.METEOR.get(), level);
        this.setOwner(owner);
    }

    @Override
    protected void defineSynchedData() {}

    @Override
    public ItemStack getItem() {
        return new ItemStack(Items.MAGMA_BLOCK);
    }

    @Override
    public void tick() {
        super.tick();
        if (this.tickCount > 200) {
            this.discard();
            return;
        }
        Vec3 v = this.getDeltaMovement();
        if (!this.level().isClientSide) {
            HitResult hit = ProjectileUtil.getHitResultOnMoveVector(this, this::canHitEntity);
            if (hit.getType() != HitResult.Type.MISS) {
                this.setPos(hit.getLocation());
                impact();
                return;
            }
        } else {
            for (int i = 0; i < 3; i++) {
                double f = i / 3.0;
                double x = this.getX() - v.x * f, y = this.getY() - v.y * f, z = this.getZ() - v.z * f;
                this.level().addParticle(ParticleTypes.FLAME, x, y + 0.3, z, 0, 0, 0);
                this.level().addParticle(ParticleTypes.LARGE_SMOKE, x, y + 0.3, z, 0, 0.02, 0);
            }
            if (this.random.nextInt(2) == 0) {
                this.level().addParticle(ParticleTypes.LAVA, this.getX(), this.getY() + 0.3, this.getZ(), 0, 0, 0);
            }
        }
        this.setPos(this.getX() + v.x, this.getY() + v.y, this.getZ() + v.z);
    }

    @Override
    protected boolean canHitEntity(Entity entity) {
        return super.canHitEntity(entity) && entity != this.getOwner() && !(entity instanceof MeteorEntity);
    }

    private void impact() {
        ServerLevel level = (ServerLevel) this.level();
        Vec3 c = this.position();
        Entity owner = this.getOwner();
        for (LivingEntity e : level.getEntitiesOfClass(LivingEntity.class, this.getBoundingBox().inflate(radius),
                e -> e.isAlive() && e != owner && !(e instanceof ArmorStand)
                        && !(e instanceof Player && owner instanceof Player)
                        && !(e instanceof TamableAnimal t && owner instanceof LivingEntity o && t.isOwnedBy(o))
                        && e.distanceToSqr(c) <= radius * radius)) {
            double falloff = 1.0 - Math.sqrt(e.distanceToSqr(c)) / (radius + 1) * 0.5;
            e.invulnerableTime = 0;
            e.hurt(this.damageSources().fireball(null, owner), (float) (damage * falloff));
            e.setSecondsOnFire(5);
            Vec3 away = e.position().subtract(c).multiply(1, 0, 1);
            away = away.lengthSqr() < 1.0E-4 ? Vec3.ZERO : away.normalize();
            e.setDeltaMovement(e.getDeltaMovement().add(away.x * 0.6, 0.45, away.z * 0.6));
            e.hurtMarked = true;
        }
        level.sendParticles(ParticleTypes.EXPLOSION, c.x, c.y + 0.5, c.z, 2, 0.5, 0.3, 0.5, 0);
        if (big) {
            level.sendParticles(ParticleTypes.EXPLOSION_EMITTER, c.x, c.y + 1, c.z, 3, 2, 0.5, 2, 0);
            level.sendParticles(ParticleTypes.FLAME, c.x, c.y + 0.5, c.z, 200, 4, 0.5, 4, 0.2);
            level.sendParticles(ParticleTypes.LAVA, c.x, c.y + 0.5, c.z, 40, 3, 0.5, 3, 0);
        }
        level.sendParticles(ParticleTypes.FLAME, c.x, c.y + 0.3, c.z, 30, 0.6, 0.2, 0.6, 0.15);
        level.sendParticles(ParticleTypes.LAVA, c.x, c.y + 0.3, c.z, 8, 0.4, 0.2, 0.4, 0);
        level.sendParticles(ParticleTypes.CAMPFIRE_COSY_SMOKE, c.x, c.y + 0.3, c.z, 4, 0.5, 0.1, 0.5, 0.03);
        level.playSound(null, c.x, c.y, c.z, SoundEvents.GENERIC_EXPLODE, SoundSource.PLAYERS, 1.4F, 0.8F + this.random.nextFloat() * 0.3F);
        this.discard();
    }

    @Override
    public boolean shouldRenderAtSqrDistance(double dist) {
        return dist < 128 * 128;
    }
}
