package com.mysticarsenal.entity;

import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.protocol.Packet;
import net.minecraft.network.protocol.game.ClientGamePacketListener;
import net.minecraft.network.protocol.game.ClientboundAddEntityPacket;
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
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;
import com.mysticarsenal.ModEntities;

import javax.annotation.Nullable;
import java.util.Optional;
import java.util.UUID;

/**
 * Bong ma cua nguoi choi. Hien len mo dan, chem muc tieu o tick STRIKE_TICK, roi tan bien.
 */
public class PhantomEchoEntity extends Entity {
    public static final int STRIKE_TICK = 30;
    public static final int LIFETIME = 46;

    private static final EntityDataAccessor<Optional<UUID>> OWNER = SynchedEntityData.defineId(PhantomEchoEntity.class, EntityDataSerializers.OPTIONAL_UUID);
    private static final EntityDataAccessor<Integer> TARGET = SynchedEntityData.defineId(PhantomEchoEntity.class, EntityDataSerializers.INT);
    private static final EntityDataAccessor<ItemStack> WEAPON = SynchedEntityData.defineId(PhantomEchoEntity.class, EntityDataSerializers.ITEM_STACK);

    private float damage;

    public PhantomEchoEntity(EntityType<? extends PhantomEchoEntity> type, Level level) {
        super(type, level);
        this.noPhysics = true;
    }

    public PhantomEchoEntity(Level level, Player owner, LivingEntity target, ItemStack weapon, float damage) {
        this(ModEntities.PHANTOM_ECHO.get(), level);
        this.damage = damage;
        this.moveTo(owner.getX(), owner.getY(), owner.getZ(), owner.getYRot(), 0.0F);
        this.entityData.set(OWNER, Optional.of(owner.getUUID()));
        this.entityData.set(TARGET, target.getId());
        this.entityData.set(WEAPON, weapon);
        faceTarget(target);
    }

    /** Bong ma xuat hien tai vi tri tuy chon (chieu thuc tinh). */
    public PhantomEchoEntity(Level level, Player owner, LivingEntity target, ItemStack weapon, float damage, Vec3 pos) {
        this(level, owner, target, weapon, damage);
        this.moveTo(pos.x, pos.y, pos.z, 0.0F, 0.0F);
        faceTarget(target);
    }

    @Override
    protected void defineSynchedData() {
        this.entityData.define(OWNER, Optional.empty());
        this.entityData.define(TARGET, -1);
        this.entityData.define(WEAPON, ItemStack.EMPTY);
    }

    @Nullable
    public UUID getOwnerId() {
        return this.entityData.get(OWNER).orElse(null);
    }

    public ItemStack getWeapon() {
        return this.entityData.get(WEAPON);
    }

    @Nullable
    public LivingEntity getTarget() {
        Entity e = this.level().getEntity(this.entityData.get(TARGET));
        return e instanceof LivingEntity living ? living : null;
    }

    private void faceTarget(Entity target) {
        double dx = target.getX() - this.getX();
        double dz = target.getZ() - this.getZ();
        float yaw = (float) (Mth.atan2(dz, dx) * (180F / Math.PI)) - 90.0F;
        this.setYRot(yaw);
        this.yRotO = yaw;
    }

    /** 0..1 do hien hinh, dung cho renderer. */
    public float getAlpha(float partialTick) {
        float t = this.tickCount + partialTick;
        if (t < 8) return t / 8F * 0.55F;
        if (t < STRIKE_TICK - 6) return 0.55F;
        if (t < STRIKE_TICK + 2) return 0.55F + (t - (STRIKE_TICK - 6)) / 8F * 0.3F;
        return Math.max(0F, 0.85F * (1F - (t - (STRIKE_TICK + 2)) / (LIFETIME - STRIKE_TICK - 2)));
    }

    /** Goc vung tay (radian) cho renderer. */
    public float getSwing(float partialTick) {
        float t = this.tickCount + partialTick;
        float windup = STRIKE_TICK - 8;
        if (t < windup) return 0F;
        if (t < STRIKE_TICK - 2) return (t - windup) / 6F;            // gio kiem len
        if (t < STRIKE_TICK + 3) return 1F - (t - (STRIKE_TICK - 2)) / 5F * 2F; // chem xuong
        return -1F;
    }

    @Override
    public void tick() {
        super.tick();
        LivingEntity target = getTarget();
        if (target != null && this.tickCount < STRIKE_TICK) {
            faceTarget(target);
        }

        if (this.level().isClientSide) {
            if (this.random.nextInt(3) == 0) {
                this.level().addParticle(ParticleTypes.REVERSE_PORTAL,
                        this.getRandomX(0.6), this.getRandomY(), this.getRandomZ(0.6), 0, 0.02, 0);
            }
            return;
        }

        if (this.tickCount == STRIKE_TICK) {
            strike(target);
        }
        if (this.tickCount >= LIFETIME) {
            this.discard();
        }
    }

    private void strike(@Nullable LivingEntity target) {
        ServerLevel server = (ServerLevel) this.level();
        server.playSound(null, getX(), getY(), getZ(), SoundEvents.PLAYER_ATTACK_SWEEP, SoundSource.PLAYERS, 1.0F, 0.6F);
        server.playSound(null, getX(), getY(), getZ(), SoundEvents.ALLAY_HURT, SoundSource.PLAYERS, 0.5F, 0.4F);
        if (target == null || !target.isAlive() || target.distanceToSqr(this) > 12 * 12) {
            return;
        }
        Player owner = getOwnerId() == null ? null : server.getPlayerByUUID(getOwnerId());
        target.invulnerableTime = 0;
        target.hurt(this.damageSources().indirectMagic(this, owner), target instanceof Player ? this.damage * 0.6F : this.damage);
        Vec3 dir = target.position().subtract(this.position()).normalize();
        target.knockback(0.4, -dir.x, -dir.z);
        // Duong chem bong ma trung ca quai dung canh muc tieu
        for (LivingEntity near : server.getEntitiesOfClass(LivingEntity.class, target.getBoundingBox().inflate(2.5),
                e -> e != target && (owner != null ? com.mysticarsenal.awaken.Skills.isTarget(owner, e) : e instanceof net.minecraft.world.entity.monster.Enemy))) {
            near.hurt(this.damageSources().indirectMagic(this, owner), this.damage * 0.4F);
        }

        Vec3 mid = target.position().add(0, target.getBbHeight() * 0.6, 0);
        server.sendParticles(ParticleTypes.SWEEP_ATTACK, mid.x, mid.y, mid.z, 1, 0, 0, 0, 0);
        server.sendParticles(ParticleTypes.SOUL, mid.x, mid.y, mid.z, 12, 0.3, 0.4, 0.3, 0.03);
        server.sendParticles(ParticleTypes.WITCH, mid.x, mid.y, mid.z, 10, 0.4, 0.4, 0.4, 0.0);
    }

    @Override
    public boolean isPickable() {
        return false;
    }

    @Override
    public boolean isPushable() {
        return false;
    }

    @Override
    public boolean shouldRenderAtSqrDistance(double dist) {
        return dist < 64 * 64;
    }

    @Override
    protected void readAdditionalSaveData(CompoundTag tag) {}

    @Override
    protected void addAdditionalSaveData(CompoundTag tag) {}

    @Override
    public Packet<ClientGamePacketListener> getAddEntityPacket() {
        return new ClientboundAddEntityPacket(this);
    }
}
