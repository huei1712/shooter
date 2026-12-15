package com.mysticarsenal.entity;

import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LightningBolt;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.TamableAnimal;
import net.minecraft.world.entity.decoration.ArmorStand;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.AbstractArrow;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.enchantment.EnchantmentHelper;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.EntityHitResult;
import net.minecraft.world.phys.Vec3;
import com.mysticarsenal.ModEntities;
import com.mysticarsenal.ModItems;

import javax.annotation.Nullable;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/** Giao Sam Set khi bay. Trung muc tieu: goi set + set lan; sau do tu bay ve chu. */
public class ThunderSpearEntity extends AbstractArrow {
    private static final float HIT_DAMAGE = 15.0F;
    private static final float CHAIN_DAMAGE = 9.0F;

    private ItemStack spearItem = ItemStack.EMPTY;
    private boolean dealtDamage;
    private int returnTicks;

    public ThunderSpearEntity(EntityType<? extends ThunderSpearEntity> type, Level level) {
        super(type, level);
    }

    public ThunderSpearEntity(Level level, LivingEntity owner, ItemStack stack) {
        super(ModEntities.THUNDER_SPEAR.get(), owner, level);
        this.spearItem = stack.copy();
    }

    public ItemStack getSpearItem() {
        return spearItem.isEmpty() ? new ItemStack(ModItems.THUNDER_SPEAR.get()) : spearItem;
    }

    @Override
    protected ItemStack getPickupItem() {
        return getSpearItem().copy();
    }

    @Override
    public void tick() {
        if (this.inGroundTime > 4) {
            this.dealtDamage = true;
        }
        Entity owner = this.getOwner();
        if ((this.dealtDamage || this.isNoPhysics()) && owner != null) {
            if (!isAcceptableReturnOwner(owner)) {
                if (!this.level().isClientSide && this.pickup == AbstractArrow.Pickup.ALLOWED) {
                    this.spawnAtLocation(this.getPickupItem(), 0.1F);
                }
                this.discard();
                return;
            }
            // Bay ve tay chu (giong dinh huong Trung thanh cap 3)
            this.setNoPhysics(true);
            Vec3 toOwner = owner.getEyePosition().subtract(this.position());
            this.setPosRaw(this.getX(), this.getY() + toOwner.y * 0.045, this.getZ());
            if (this.level().isClientSide) {
                this.yOld = this.getY();
            }
            this.setDeltaMovement(this.getDeltaMovement().scale(0.95).add(toOwner.normalize().scale(0.15)));
            if (this.returnTicks == 0) {
                this.playSound(SoundEvents.TRIDENT_RETURN, 10.0F, 1.0F);
            }
            this.returnTicks++;
        }
        super.tick();
        if (this.level().isClientSide && !this.inGround && this.random.nextInt(2) == 0) {
            this.level().addParticle(ParticleTypes.ELECTRIC_SPARK, this.getX(), this.getY(), this.getZ(),
                    (random.nextDouble() - 0.5) * 0.2, (random.nextDouble() - 0.5) * 0.2, (random.nextDouble() - 0.5) * 0.2);
        }
    }

    private static boolean isAcceptableReturnOwner(Entity owner) {
        return owner.isAlive() && (!(owner instanceof ServerPlayer) || !owner.isSpectator());
    }

    @Nullable
    @Override
    protected EntityHitResult findHitEntity(Vec3 start, Vec3 end) {
        return this.dealtDamage ? null : super.findHitEntity(start, end);
    }

    @Override
    protected void onHitEntity(EntityHitResult result) {
        Entity target = result.getEntity();
        Entity owner = this.getOwner();
        DamageSource source = this.damageSources().trident(this, owner == null ? this : owner);
        this.dealtDamage = true;
        if (target.hurt(source, HIT_DAMAGE)) {
            if (target.getType() == EntityType.ENDERMAN) return;
            if (target instanceof LivingEntity living && owner instanceof LivingEntity livingOwner) {
                EnchantmentHelper.doPostHurtEffects(living, livingOwner);
                EnchantmentHelper.doPostDamageEffects(livingOwner, living);
            }
        }
        this.setDeltaMovement(this.getDeltaMovement().multiply(-0.01, -0.1, -0.01));
        this.playSound(SoundEvents.TRIDENT_HIT, 1.0F, 1.0F);
        if (this.level() instanceof ServerLevel server) {
            strike(server, target, owner);
        }
    }

    /** Goi set xuong muc tieu chinh, roi lan sang cac quai gan do. */
    private void strike(ServerLevel level, Entity first, @Nullable Entity owner) {
        LightningBolt bolt = EntityType.LIGHTNING_BOLT.create(level);
        if (bolt != null) {
            bolt.moveTo(Vec3.atBottomCenterOf(first.blockPosition()));
            bolt.setVisualOnly(true);
            level.addFreshEntity(bolt);
        }
        int maxChain = level.isRainingAt(first.blockPosition()) || level.isThundering() ? 10 : 5;
        List<Entity> struck = new ArrayList<>();
        struck.add(first);
        Entity from = first;
        for (int i = 0; i < maxChain; i++) {
            Entity src = from;
            LivingEntity next = level.getEntitiesOfClass(LivingEntity.class, src.getBoundingBox().inflate(9.0),
                            e -> e.isAlive() && !struck.contains(e) && e != owner && !(e instanceof ArmorStand)
                                    && !(e instanceof TamableAnimal t && owner instanceof LivingEntity o && t.isOwnedBy(o))
                                    && !(e instanceof Player && owner instanceof Player))
                    .stream().min(Comparator.comparingDouble(e -> e.distanceToSqr(src))).orElse(null);
            if (next == null) break;
            sparkLine(level, src.getBoundingBox().getCenter(), next.getBoundingBox().getCenter());
            next.hurt(this.damageSources().indirectMagic(this, owner), CHAIN_DAMAGE);
            next.addEffect(new MobEffectInstance(MobEffects.GLOWING, 40, 0));
            next.addEffect(new MobEffectInstance(MobEffects.MOVEMENT_SLOWDOWN, 40, 1));
            struck.add(next);
            from = next;
        }
        if (struck.size() > 1) {
            level.playSound(null, first.getX(), first.getY(), first.getZ(), SoundEvents.LIGHTNING_BOLT_IMPACT, SoundSource.PLAYERS, 1.2F, 1.4F);
        }
    }

    private static void sparkLine(ServerLevel level, Vec3 a, Vec3 b) {
        Vec3 d = b.subtract(a);
        int steps = Math.max(4, (int) (d.length() * 4));
        for (int i = 0; i <= steps; i++) {
            Vec3 p = a.add(d.scale(i / (double) steps));
            double jitter = 0.18;
            level.sendParticles(ParticleTypes.ELECTRIC_SPARK, p.x, p.y, p.z, 2, jitter, jitter, jitter, 0.0);
            if (i % 3 == 0) level.sendParticles(ParticleTypes.END_ROD, p.x, p.y, p.z, 1, 0.05, 0.05, 0.05, 0.0);
        }
    }

    @Override
    protected boolean tryPickup(Player player) {
        return super.tryPickup(player) || this.isNoPhysics() && this.ownedBy(player) && player.getInventory().add(this.getPickupItem());
    }

    @Override
    public void playerTouch(Player player) {
        if (this.ownedBy(player) || this.getOwner() == null) {
            super.playerTouch(player);
        }
    }

    @Override
    protected SoundEvent getDefaultHitGroundSoundEvent() {
        return SoundEvents.TRIDENT_HIT_GROUND;
    }

    @Override
    protected float getWaterInertia() {
        return 0.99F;
    }

    @Override
    public boolean shouldRender(double x, double y, double z) {
        return true;
    }

    @Override
    public void readAdditionalSaveData(CompoundTag tag) {
        super.readAdditionalSaveData(tag);
        if (tag.contains("Spear", 10)) {
            this.spearItem = ItemStack.of(tag.getCompound("Spear"));
        }
        this.dealtDamage = tag.getBoolean("DealtDamage");
    }

    @Override
    public void addAdditionalSaveData(CompoundTag tag) {
        super.addAdditionalSaveData(tag);
        tag.put("Spear", getSpearItem().save(new CompoundTag()));
        tag.putBoolean("DealtDamage", this.dealtDamage);
    }

    @Override
    public void tickDespawn() {
        if (this.pickup != AbstractArrow.Pickup.ALLOWED) {
            super.tickDespawn();
        }
    }
}
