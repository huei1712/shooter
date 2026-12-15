package com.mysticarsenal.entity;

import com.mysticarsenal.ModEntities;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.network.protocol.Packet;
import net.minecraft.network.protocol.game.ClientGamePacketListener;
import net.minecraft.network.protocol.game.ClientboundAddEntityPacket;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.TamableAnimal;
import net.minecraft.world.entity.decoration.ArmorStand;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;

import javax.annotation.Nullable;
import java.util.List;
import java.util.UUID;

/** Ho den cua Kiem Hu Khong: hut quai trong 8 block vao tam, gay sat thuong, roi sup do va no. */
public class BlackHoleEntity extends Entity {
    public static final int LIFETIME = 70;
    private static final double PULL_RADIUS = 9.0;

    @Nullable
    private UUID ownerId;

    public BlackHoleEntity(EntityType<? extends BlackHoleEntity> type, Level level) {
        super(type, level);
        this.noPhysics = true;
    }

    public BlackHoleEntity(Level level, Player owner, Vec3 pos) {
        this(ModEntities.BLACK_HOLE.get(), level);
        this.ownerId = owner.getUUID();
        this.setPos(pos);
    }

    @Nullable
    private Player owner() {
        return ownerId == null ? null : this.level().getPlayerByUUID(ownerId);
    }

    private List<LivingEntity> victims(double radius) {
        Player owner = owner();
        return this.level().getEntitiesOfClass(LivingEntity.class, this.getBoundingBox().inflate(radius),
                e -> e.isAlive() && e != owner && !(e instanceof ArmorStand) && !(e instanceof Player p && p.isCreative())
                        && !(e instanceof TamableAnimal t && owner != null && t.isOwnedBy(owner))
                        && e.distanceToSqr(this) <= radius * radius);
    }

    /** 0..1, dung cho renderer: lon dan roi co lai truoc khi no. */
    public float getSize(float partialTick) {
        float t = this.tickCount + partialTick;
        if (t < 10) return t / 10F;
        if (t > LIFETIME - 8) return Math.max(0.05F, (LIFETIME - t) / 8F);
        return 1F + (float) Math.sin(t * 0.3) * 0.06F;
    }

    @Override
    public void tick() {
        super.tick();
        Vec3 c = this.position();
        if (this.level().isClientSide) {
            clientParticles(c);
            return;
        }
        ServerLevel level = (ServerLevel) this.level();
        if (this.tickCount < LIFETIME) {
            for (LivingEntity e : victims(PULL_RADIUS)) {
                Vec3 to = c.subtract(e.position().add(0, e.getBbHeight() / 2, 0));
                double dist = Math.max(0.5, to.length());
                double strength = 0.12 + 0.35 * (1 - dist / PULL_RADIUS);
                Vec3 pull = to.normalize().scale(strength);
                e.setDeltaMovement(e.getDeltaMovement().scale(0.6).add(pull));
                e.hurtMarked = true;
                e.resetFallDistance();
                if (this.tickCount % 10 == 0 && dist < 3.0) {
                    e.invulnerableTime = 0;
                    e.hurt(this.damageSources().indirectMagic(this, owner()), 5.0F);
                }
            }
            if (this.tickCount % 20 == 0) {
                level.playSound(null, c.x, c.y, c.z, SoundEvents.PORTAL_AMBIENT, SoundSource.PLAYERS, 1.0F, 0.5F);
            }
        } else {
            collapse(level, c);
            this.discard();
        }
    }

    private void collapse(ServerLevel level, Vec3 c) {
        for (LivingEntity e : victims(6.0)) {
            e.invulnerableTime = 0;
            e.hurt(this.damageSources().indirectMagic(this, owner()), 22.0F);
            Vec3 away = e.position().subtract(c);
            away = away.lengthSqr() < 1.0E-4 ? new Vec3(0, 1, 0) : away.normalize();
            e.setDeltaMovement(away.x * 1.4, 0.8, away.z * 1.4);
            e.hurtMarked = true;
        }
        level.sendParticles(ParticleTypes.EXPLOSION_EMITTER, c.x, c.y, c.z, 1, 0, 0, 0, 0);
        level.sendParticles(ParticleTypes.REVERSE_PORTAL, c.x, c.y, c.z, 120, 0.3, 0.3, 0.3, 1.2);
        level.sendParticles(ParticleTypes.DRAGON_BREATH, c.x, c.y, c.z, 80, 0.4, 0.4, 0.4, 0.25);
        level.sendParticles(ParticleTypes.END_ROD, c.x, c.y, c.z, 40, 0.2, 0.2, 0.2, 0.6);
        level.playSound(null, c.x, c.y, c.z, SoundEvents.GENERIC_EXPLODE, SoundSource.PLAYERS, 2.0F, 0.6F);
        level.playSound(null, c.x, c.y, c.z, SoundEvents.WARDEN_SONIC_BOOM, SoundSource.PLAYERS, 1.0F, 0.5F);
    }

    private void clientParticles(Vec3 c) {
        float size = getSize(0);
        // Dia boi tu xoay quanh ho den
        for (int i = 0; i < 6; i++) {
            double a = this.tickCount * 0.35 + i * Math.PI / 3 + this.random.nextDouble() * 0.3;
            double r = (2.6 + this.random.nextDouble() * 0.8) * size;
            double x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
            double y = c.y + (this.random.nextDouble() - 0.5) * 0.3;
            this.level().addParticle(ParticleTypes.REVERSE_PORTAL, x, y, z, -Math.sin(a) * 0.15, 0, Math.cos(a) * 0.15);
        }
        for (int i = 0; i < 3; i++) {
            Vec3 p = c.add((this.random.nextDouble() - 0.5) * 12, (this.random.nextDouble() - 0.5) * 8, (this.random.nextDouble() - 0.5) * 12);
            Vec3 v = c.subtract(p).scale(0.08);
            this.level().addParticle(ParticleTypes.PORTAL, p.x, p.y, p.z, v.x, v.y, v.z);
        }
        if (this.random.nextInt(2) == 0) {
            this.level().addParticle(ParticleTypes.DRAGON_BREATH, c.x, c.y, c.z,
                    (this.random.nextDouble() - 0.5) * 0.2, (this.random.nextDouble() - 0.5) * 0.2, (this.random.nextDouble() - 0.5) * 0.2);
        }
    }

    @Override
    protected void defineSynchedData() {}

    @Override
    protected void readAdditionalSaveData(CompoundTag tag) {
        if (tag.hasUUID("Owner")) ownerId = tag.getUUID("Owner");
    }

    @Override
    protected void addAdditionalSaveData(CompoundTag tag) {
        if (ownerId != null) tag.putUUID("Owner", ownerId);
    }

    @Override
    public boolean isPickable() {
        return false;
    }

    @Override
    public boolean shouldRenderAtSqrDistance(double dist) {
        return dist < 96 * 96;
    }

    @Override
    public Packet<ClientGamePacketListener> getAddEntityPacket() {
        return new ClientboundAddEntityPacket(this);
    }
}
