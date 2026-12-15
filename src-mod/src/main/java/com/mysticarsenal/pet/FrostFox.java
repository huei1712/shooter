package com.mysticarsenal.pet;

import com.mysticarsenal.ModItems;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.ai.attributes.AttributeSupplier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.ai.goal.FloatGoal;
import net.minecraft.world.entity.ai.goal.MeleeAttackGoal;
import net.minecraft.world.entity.animal.Fox;
import net.minecraft.world.level.Level;

import javax.annotation.Nullable;
import java.util.UUID;

/** Cao Bang: chay theo chu, can lam cham va dong bang ke dich. */
public class FrostFox extends Fox implements ElementPet {
    @Nullable
    private UUID ownerId;

    public FrostFox(EntityType<? extends FrostFox> type, Level level) {
        super(type, level);
        this.setVariant(Fox.Type.SNOW);
        this.setCanPickUpLoot(false);
        this.setPersistenceRequired();
    }

    public static AttributeSupplier.Builder createAttributes() {
        return Fox.createAttributes().add(Attributes.MAX_HEALTH, 40).add(Attributes.ATTACK_DAMAGE, 8)
                .add(Attributes.MOVEMENT_SPEED, 0.38).add(Attributes.FOLLOW_RANGE, 32);
    }

    private void resetGoals() {
        this.goalSelector.removeAllGoals(g -> true);
        this.targetSelector.removeAllGoals(g -> true);
        this.goalSelector.addGoal(0, new FloatGoal(this));
        this.goalSelector.addGoal(2, new MeleeAttackGoal(this, 1.4, true));
        this.goalSelector.addGoal(3, new PetLogic.FollowGoal(this, 1.3));
        this.targetSelector.addGoal(1, new PetLogic.TargetGoal(this));
    }

    @Override
    protected void registerGoals() {
        super.registerGoals();
        resetGoals();
    }

    @Override
    public boolean doHurtTarget(Entity target) {
        boolean r = super.doHurtTarget(target);
        if (r && target instanceof LivingEntity t) {
            t.addEffect(new MobEffectInstance(MobEffects.MOVEMENT_SLOWDOWN, 60, 2));
            t.setTicksFrozen(Math.min(t.getTicksFrozen() + 80, 300));
        }
        return r;
    }

    @Override
    public void tick() {
        super.tick();
        if (level().isClientSide && random.nextInt(4) == 0) {
            level().addParticle(ParticleTypes.SNOWFLAKE, getRandomX(0.5), getRandomY(), getRandomZ(0.5), 0, 0.01, 0);
        }
    }

    @Override
    public boolean canFreeze() {
        return false;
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
        PetLogic.dropStone(this, ModItems.FROST_FOX_STONE.get());
    }

    @Override
    public boolean removeWhenFarAway(double d) {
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
        resetGoals(); // Fox tu them goal san moi khi doc du lieu
    }
}
