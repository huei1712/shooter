package com.mysticarsenal.entity;

import com.mysticarsenal.ModEntities;
import net.minecraft.core.particles.BlockParticleOption;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.TamableAnimal;
import net.minecraft.world.entity.decoration.ArmorStand;
import net.minecraft.world.entity.projectile.AbstractArrow;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.EntityHitResult;
import net.minecraft.world.phys.Vec3;

/** Ten bang: trung dau cung no thanh vu bang, gay sat thuong, lam cham va dong bang. */
public class IceArrowEntity extends AbstractArrow {
    private float novaRadius = 3.0F;
    private float novaDamage = 7.0F;
    private boolean exploded;

    public IceArrowEntity(EntityType<? extends IceArrowEntity> type, Level level) {
        super(type, level);
    }

    public IceArrowEntity(Level level, LivingEntity shooter) {
        super(ModEntities.ICE_ARROW.get(), shooter, level);
        this.pickup = Pickup.DISALLOWED;
    }

    public void setNova(float radius, float damage) {
        this.novaRadius = radius;
        this.novaDamage = damage;
    }

    @Override
    public void tick() {
        super.tick();
        if (this.level().isClientSide && !this.inGround) {
            this.level().addParticle(ParticleTypes.SNOWFLAKE, getX(), getY(), getZ(), 0, 0, 0);
        }
        if (this.inGround && this.inGroundTime > 40) this.discard();
    }

    @Override
    protected void onHitEntity(EntityHitResult result) {
        nova(result.getEntity().position().add(0, result.getEntity().getBbHeight() / 2, 0));
        super.onHitEntity(result);
    }

    @Override
    protected void onHitBlock(BlockHitResult result) {
        super.onHitBlock(result);
        nova(result.getLocation());
    }

    private void nova(Vec3 c) {
        if (exploded || !(this.level() instanceof ServerLevel level)) return;
        exploded = true;
        Entity owner = this.getOwner();
        double r = novaRadius;
        for (LivingEntity e : level.getEntitiesOfClass(LivingEntity.class, this.getBoundingBox().inflate(r + 1),
                e -> e != owner && e.isAlive() && !(e instanceof ArmorStand) && e.distanceToSqr(c) <= r * r
                        && !(e instanceof TamableAnimal t && owner instanceof LivingEntity o && t.isOwnedBy(o))
                        && !(owner instanceof LivingEntity o2 && o2.isAlliedTo(e)))) {
            e.invulnerableTime = 0;
            e.hurt(this.damageSources().indirectMagic(this, owner), novaDamage);
            e.addEffect(new MobEffectInstance(MobEffects.MOVEMENT_SLOWDOWN, 100, 2));
            e.setTicksFrozen(Math.min(e.getTicksFrozen() + 160, 300));
        }
        BlockParticleOption ice = new BlockParticleOption(ParticleTypes.BLOCK, Blocks.PACKED_ICE.defaultBlockState());
        level.sendParticles(ice, c.x, c.y, c.z, 30, r * 0.4, 0.4, r * 0.4, 0.2);
        level.sendParticles(ParticleTypes.SNOWFLAKE, c.x, c.y, c.z, 40, r * 0.5, 0.5, r * 0.5, 0.05);
        level.playSound(null, c.x, c.y, c.z, SoundEvents.GLASS_BREAK, SoundSource.PLAYERS, 1.0F, 1.4F);
    }

    @Override
    protected ItemStack getPickupItem() {
        return new ItemStack(Items.ARROW);
    }
}
