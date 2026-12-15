package com.mysticarsenal.pet;

import com.mysticarsenal.ModItems;
import com.mysticarsenal.boss.BossUtil;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.level.ServerLevel;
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
import net.minecraft.world.entity.animal.Bee;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.EvokerFangs;
import net.minecraft.world.level.Level;

import javax.annotation.Nullable;
import java.util.UUID;

/** Ong Tinh Linh: chich doc (khong chet sau khi chich), goi re cay duoi ke dich, hoi mau cho chu. */
public class SpiritBee extends Bee implements ElementPet {
    @Nullable
    private UUID ownerId;
    private int healCd = 60, rootCd = 80;

    public SpiritBee(EntityType<? extends SpiritBee> type, Level level) {
        super(type, level);
        this.setPersistenceRequired();
    }

    public static AttributeSupplier.Builder createAttributes() {
        return Bee.createAttributes().add(Attributes.MAX_HEALTH, 30).add(Attributes.ATTACK_DAMAGE, 5).add(Attributes.FOLLOW_RANGE, 32);
    }

    private void resetGoals() {
        this.goalSelector.removeAllGoals(g -> true);
        this.targetSelector.removeAllGoals(g -> true);
        this.goalSelector.addGoal(0, new FloatGoal(this));
        this.goalSelector.addGoal(2, new MeleeAttackGoal(this, 1.4, true));
        this.goalSelector.addGoal(3, new PetLogic.FollowGoal(this, 1.2));
        this.targetSelector.addGoal(1, new PetLogic.TargetGoal(this));
    }

    @Override
    protected void registerGoals() {
        super.registerGoals();
        resetGoals();
    }

    @Override
    public boolean doHurtTarget(Entity target) {
        boolean r = target.hurt(this.damageSources().mobAttack(this), (float) this.getAttributeValue(Attributes.ATTACK_DAMAGE));
        if (r && target instanceof LivingEntity t) t.addEffect(new MobEffectInstance(MobEffects.POISON, 100, 1));
        return r;
    }

    @Override
    protected void customServerAiStep() {
        super.customServerAiStep();
        this.setRemainingPersistentAngerTime(0);
        Player o = PetLogic.owner(this);
        if (o == null) return;
        ServerLevel level = (ServerLevel) level();
        if (--healCd <= 0 && o.getHealth() < o.getMaxHealth() && distanceToSqr(o) < 12 * 12) {
            healCd = 100;
            o.heal(3.0F);
            level.sendParticles(ParticleTypes.HEART, o.getX(), o.getY(1.2), o.getZ(), 3, 0.3, 0.3, 0.3, 0);
            level.sendParticles(ParticleTypes.HAPPY_VILLAGER, getX(), getY(), getZ(), 8, 0.3, 0.3, 0.3, 0);
        }
        LivingEntity t = getTarget();
        if (t != null && t.isAlive() && --rootCd <= 0 && distanceToSqr(t) < 16 * 16) {
            rootCd = 120;
            for (int i = 0; i < 5; i++) {
                double a = Math.PI * 2 * i / 5;
                double x = t.getX() + Math.cos(a) * 0.9, z = t.getZ() + Math.sin(a) * 0.9;
                double y = BossUtil.groundY(level, x, z, t.getY() - 3, t.getY() + 1);
                if (!Double.isNaN(y)) level.addFreshEntity(new EvokerFangs(level, x, y, z, (float) a, i * 2, this));
            }
        }
    }

    @Override
    public void tick() {
        super.tick();
        if (level().isClientSide && random.nextInt(4) == 0) {
            level().addParticle(ParticleTypes.SPORE_BLOSSOM_AIR, getRandomX(0.4), getRandomY(), getRandomZ(0.4), 0, 0, 0);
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
        PetLogic.dropStone(this, ModItems.SPIRIT_BEE_STONE.get());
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
        resetGoals();
    }
}
