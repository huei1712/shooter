package com.mysticarsenal.entity;

import net.minecraft.core.particles.DustParticleOptions;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.protocol.Packet;
import net.minecraft.network.protocol.game.ClientGamePacketListener;
import net.minecraft.network.syncher.EntityDataAccessor;
import net.minecraft.network.syncher.EntityDataSerializers;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.AbstractArrow;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;
import net.minecraftforge.network.NetworkHooks;
import org.joml.Vector3f;
import com.mysticarsenal.ModEntities;

import javax.annotation.Nullable;
import java.util.List;

/**
 * Mui ten thoi gian: bay vai tick roi dong bang giua khong trung cho toi khi duoc tha.
 */
public class ChronoArrowEntity extends AbstractArrow {
    private static final EntityDataAccessor<Boolean> FROZEN = SynchedEntityData.defineId(ChronoArrowEntity.class, EntityDataSerializers.BOOLEAN);
    private static final EntityDataAccessor<Vector3f> LAUNCH = SynchedEntityData.defineId(ChronoArrowEntity.class, EntityDataSerializers.VECTOR3);
    private static final EntityDataAccessor<Boolean> RELEASED = SynchedEntityData.defineId(ChronoArrowEntity.class, EntityDataSerializers.BOOLEAN);

    public static final int MAX_FROZEN_TICKS = 20 * 15;
    private static final double RELEASE_SPEED = 1.2;
    private static final DustParticleOptions GOLD = new DustParticleOptions(new Vector3f(1.0F, 0.8F, 0.25F), 0.8F);
    private static final DustParticleOptions CYAN = new DustParticleOptions(new Vector3f(0.3F, 0.95F, 1.0F), 0.7F);

    private int freezeDelay = 2;
    private int flightTicks;
    private int frozenTicks;

    public ChronoArrowEntity(EntityType<? extends ChronoArrowEntity> type, Level level) {
        super(type, level);
    }

    public ChronoArrowEntity(Level level, LivingEntity shooter) {
        super(ModEntities.CHRONO_ARROW.get(), shooter, level);
    }

    @Override
    protected void defineSynchedData() {
        super.defineSynchedData();
        this.entityData.define(FROZEN, false);
        this.entityData.define(LAUNCH, new Vector3f());
        this.entityData.define(RELEASED, false);
    }

    public void setFreezeDelay(int ticks) {
        this.freezeDelay = ticks;
    }

    public boolean isFrozen() {
        return this.entityData.get(FROZEN);
    }

    public boolean isReleased() {
        return this.entityData.get(RELEASED);
    }

    public static List<ChronoArrowEntity> findFrozen(Player owner) {
        return owner.level().getEntitiesOfClass(ChronoArrowEntity.class, owner.getBoundingBox().inflate(96),
                a -> a.isFrozen() && a.getOwner() == owner);
    }

    @Override
    public void tick() {
        if (isFrozen()) {
            // Dung yen: chi chay tick co ban, khong di chuyen, khong xoay
            this.baseTick();
            this.setDeltaMovement(Vec3.ZERO);
            frozenTicks++;
            if (level().isClientSide) {
                frozenParticles();
            } else if (frozenTicks > MAX_FROZEN_TICKS || getOwner() == null || !getOwner().isAlive()) {
                release();
            }
            return;
        }

        super.tick();

        if (level().isClientSide) {
            if (isReleased() && !this.inGround) {
                Vec3 p = position();
                level().addParticle(GOLD, p.x, p.y, p.z, 0, 0, 0);
                level().addParticle(ParticleTypes.END_ROD, p.x, p.y, p.z, 0, 0, 0);
            }
            return;
        }

        if (!this.inGround && freezeDelay >= 0 && !isReleased()) {
            if (++flightTicks >= freezeDelay) {
                freeze();
            }
        }
    }

    private void frozenParticles() {
        Vec3 p = position();
        double t = (this.tickCount % 40) / 40.0 * Math.PI * 2;
        double r = 0.35;
        // Vong tron vang quay quanh mui ten nhu kim dong ho
        level().addParticle(GOLD, p.x + Math.cos(t) * r, p.y + Math.sin(t) * r, p.z, 0, 0, 0);
        level().addParticle(CYAN, p.x - Math.cos(t) * r, p.y - Math.sin(t) * r, p.z, 0, 0, 0);
        if (this.random.nextInt(6) == 0) {
            level().addParticle(ParticleTypes.ENCHANT, p.x, p.y + 0.3, p.z,
                    (random.nextDouble() - 0.5) * 0.6, 0.2, (random.nextDouble() - 0.5) * 0.6);
        }
    }

    private void freeze() {
        Vec3 v = getDeltaMovement();
        this.entityData.set(LAUNCH, new Vector3f((float) v.x, (float) v.y, (float) v.z));
        this.entityData.set(FROZEN, true);
        this.setNoGravity(true);
        this.setDeltaMovement(Vec3.ZERO);
        this.freezeDelay = -1;
        this.frozenTicks = 0;
        level().playSound(null, getX(), getY(), getZ(), SoundEvents.AMETHYST_CLUSTER_HIT, SoundSource.PLAYERS, 1.0F, 1.6F);
        if (level() instanceof ServerLevel server) {
            server.sendParticles(ParticleTypes.FLASH, getX(), getY(), getZ(), 1, 0, 0, 0, 0);
        }
    }

    /** Tha mui ten theo huong ban dau. */
    public void release() {
        release(null);
    }

    /**
     * Tha mui ten. Neu co diem ngam, mui ten lao thang toi diem do; neu khong, bay tiep theo huong ban dau.
     */
    public void release(@Nullable Vec3 target) {
        if (!isFrozen()) return;
        Vec3 vel;
        if (target != null && target.distanceToSqr(position()) > 1.0) {
            vel = target.subtract(position()).normalize().scale(4.0);
        } else {
            vel = launchVelocity();
        }
        this.entityData.set(LAUNCH, new Vector3f((float) vel.x, (float) vel.y, (float) vel.z));
        this.entityData.set(FROZEN, false);
        this.entityData.set(RELEASED, true);
        this.setNoGravity(false);
        this.setDeltaMovement(vel);
        this.shootFacing(vel);
        this.setBaseDamage(getBaseDamage() * 1.6);
        this.setPierceLevel((byte) 1);
        this.setCritArrow(true);
        this.hasImpulse = true;
        level().playSound(null, getX(), getY(), getZ(), SoundEvents.AMETHYST_BLOCK_CHIME, SoundSource.PLAYERS, 1.5F, 0.7F);
        level().playSound(null, getX(), getY(), getZ(), SoundEvents.BELL_RESONATE, SoundSource.PLAYERS, 0.4F, 2.0F);
        if (level() instanceof ServerLevel server) {
            server.sendParticles(ParticleTypes.END_ROD, getX(), getY(), getZ(), 8, 0.1, 0.1, 0.1, 0.08);
        }
    }

    private void shootFacing(Vec3 v) {
        double h = v.horizontalDistance();
        this.setYRot((float) (Mth.atan2(v.x, v.z) * (180F / Math.PI)));
        this.setXRot((float) (Mth.atan2(v.y, h) * (180F / Math.PI)));
        this.yRotO = getYRot();
        this.xRotO = getXRot();
    }

    private Vec3 launchVelocity() {
        Vector3f l = this.entityData.get(LAUNCH);
        Vec3 v = new Vec3(l.x, l.y, l.z);
        double len = v.length();
        if (len < 1.0E-4) return Vec3.ZERO;
        // Giu huong, dat lai toc do toi thieu 2.5 block/tick
        return v.scale(Math.max(len, 2.5) * RELEASE_SPEED / len);
    }

    @Override
    public void onSyncedDataUpdated(EntityDataAccessor<?> key) {
        super.onSyncedDataUpdated(key);
        if (level().isClientSide && (FROZEN.equals(key) || LAUNCH.equals(key) || RELEASED.equals(key))) {
            if (isFrozen()) {
                setDeltaMovement(Vec3.ZERO);
            } else if (isReleased()) {
                Vector3f l = this.entityData.get(LAUNCH);
                Vec3 v = new Vec3(l.x, l.y, l.z);
                if (v.lengthSqr() > 0) {
                    setDeltaMovement(v);
                    shootFacing(v);
                }
            }
        }
    }

    @Override
    protected boolean canHitEntity(Entity entity) {
        return entity != getOwner() && super.canHitEntity(entity);
    }

    @Override
    protected ItemStack getPickupItem() {
        return new ItemStack(Items.ARROW);
    }

    @Override
    public void addAdditionalSaveData(CompoundTag tag) {
        super.addAdditionalSaveData(tag);
        tag.putBoolean("ChronoFrozen", isFrozen());
        tag.putBoolean("ChronoReleased", isReleased());
        Vector3f l = this.entityData.get(LAUNCH);
        tag.putFloat("LaunchX", l.x);
        tag.putFloat("LaunchY", l.y);
        tag.putFloat("LaunchZ", l.z);
        tag.putInt("FreezeDelay", freezeDelay);
    }

    @Override
    public void readAdditionalSaveData(CompoundTag tag) {
        super.readAdditionalSaveData(tag);
        this.entityData.set(LAUNCH, new Vector3f(tag.getFloat("LaunchX"), tag.getFloat("LaunchY"), tag.getFloat("LaunchZ")));
        this.entityData.set(FROZEN, tag.getBoolean("ChronoFrozen"));
        this.entityData.set(RELEASED, tag.getBoolean("ChronoReleased"));
        this.freezeDelay = tag.contains("FreezeDelay") ? tag.getInt("FreezeDelay") : -1;
    }

    @Override
    public Packet<ClientGamePacketListener> getAddEntityPacket() {
        return NetworkHooks.getEntitySpawningPacket(this);
    }
}
