package com.mysticarsenal.boss;

import com.mysticarsenal.ModItems;
import com.mysticarsenal.entity.IceArrowEntity;
import net.minecraft.core.BlockPos;
import net.minecraft.core.particles.BlockParticleOption;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerBossEvent;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.tags.DamageTypeTags;
import net.minecraft.world.BossEvent;
import net.minecraft.world.DifficultyInstance;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.ai.attributes.AttributeSupplier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.ai.goal.FloatGoal;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.ai.goal.LookAtPlayerGoal;
import net.minecraft.world.entity.ai.goal.WaterAvoidingRandomStrollGoal;
import net.minecraft.world.entity.ai.goal.target.HurtByTargetGoal;
import net.minecraft.world.entity.ai.goal.target.NearestAttackableTargetGoal;
import net.minecraft.world.entity.monster.AbstractSkeleton;
import net.minecraft.world.entity.monster.Monster;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.phys.Vec3;

import java.util.EnumSet;

/** Bang Hau: bo xuong bang khong lo cam Bang Hai Cung. Ban ten bang, gai bang tu dat, bao tuyet khi duoi nua mau. */
public class IceBoss extends AbstractSkeleton implements MysticBoss {
    private final ServerBossEvent bossEvent = new ServerBossEvent(Component.translatable("entity.mysticarsenal.ice_boss"),
            BossEvent.BossBarColor.BLUE, BossEvent.BossBarOverlay.NOTCHED_10);
    private int volleyCd = 30, spikeCd = 90, spikeTimer, blizzardCd = 80, blizzardTicks, blinkCd, strafeDir = 1, strafeTime;
    private Vec3 spikeAt = Vec3.ZERO;

    public IceBoss(EntityType<? extends IceBoss> type, Level level) {
        super(type, level);
        this.xpReward = 500;
        this.setPersistenceRequired();
        this.setItemSlot(EquipmentSlot.MAINHAND, new ItemStack(ModItems.TIDEFROST_BOW.get()));
        this.setDropChance(EquipmentSlot.MAINHAND, 0.0F);
        this.bossEvent.setDarkenScreen(true);
    }

    public static AttributeSupplier.Builder createAttributes() {
        return Monster.createMonsterAttributes().add(Attributes.MAX_HEALTH, 400).add(Attributes.ATTACK_DAMAGE, 10)
                .add(Attributes.MOVEMENT_SPEED, 0.32).add(Attributes.FOLLOW_RANGE, 48).add(Attributes.ARMOR, 12)
                .add(Attributes.KNOCKBACK_RESISTANCE, 0.9);
    }

    @Override
    protected void registerGoals() {
        this.goalSelector.addGoal(0, new FloatGoal(this));
        this.goalSelector.addGoal(2, new IceBossGoal());
        this.goalSelector.addGoal(7, new WaterAvoidingRandomStrollGoal(this, 1.0));
        this.goalSelector.addGoal(8, new LookAtPlayerGoal(this, Player.class, 16.0F));
        this.targetSelector.addGoal(1, new HurtByTargetGoal(this));
        this.targetSelector.addGoal(2, new NearestAttackableTargetGoal<>(this, Player.class, false));
    }

    @Override
    public void reassessWeaponGoal() {
        // Khong dung goal cung/kiem mac dinh cua bo xuong
    }

    @Override
    protected void populateDefaultEquipmentSlots(net.minecraft.util.RandomSource random, DifficultyInstance difficulty) {
    }

    @Override
    protected boolean isSunBurnTick() {
        return false;
    }

    @Override
    protected SoundEvent getStepSound() {
        return SoundEvents.STRAY_STEP;
    }

    @Override
    protected SoundEvent getAmbientSound() {
        return SoundEvents.STRAY_AMBIENT;
    }

    @Override
    protected SoundEvent getHurtSound(DamageSource source) {
        return SoundEvents.STRAY_HURT;
    }

    @Override
    protected SoundEvent getDeathSound() {
        return SoundEvents.STRAY_DEATH;
    }

    @Override
    public boolean canFreeze() {
        return false;
    }

    @Override
    public boolean hurt(DamageSource source, float amount) {
        if (source.is(DamageTypeTags.IS_FIRE)) amount *= 1.5F; // yeu lua
        return super.hurt(source, amount);
    }

    private boolean enraged() {
        return this.getHealth() < this.getMaxHealth() / 2;
    }

    private void abilities(LivingEntity t) {
        ServerLevel level = (ServerLevel) this.level();
        boolean rage = enraged();
        if (--volleyCd <= 0) {
            volleyCd = rage ? 18 : 28;
            int n = rage ? 3 : 1;
            for (int i = 0; i < n; i++) {
                IceArrowEntity arrow = new IceArrowEntity(level, this);
                arrow.setNova(2.5F, 6.0F);
                arrow.setBaseDamage(5.0);
                double dx = t.getX() - this.getX(), dz = t.getZ() - this.getZ();
                double dy = t.getY(0.33) - arrow.getY();
                double h = Math.sqrt(dx * dx + dz * dz);
                arrow.shoot(dx, dy + h * 0.2, dz, 2.4F, 3.0F + i * 6);
                level.addFreshEntity(arrow);
            }
            level.playSound(null, this.blockPosition(), SoundEvents.SKELETON_SHOOT, SoundSource.HOSTILE, 1.5F, 0.6F);
        }
        if (--spikeCd <= 0 && spikeTimer == 0) {
            spikeCd = rage ? 80 : 120;
            spikeTimer = 22;
            spikeAt = t.position();
        }
        if (spikeTimer > 0) {
            for (int i = 0; i < 10; i++) {
                double a = Math.PI * 2 * i / 10 + spikeTimer * 0.2;
                level.sendParticles(ParticleTypes.SNOWFLAKE, spikeAt.x + Math.cos(a) * 2.5, spikeAt.y + 0.2, spikeAt.z + Math.sin(a) * 2.5, 1, 0, 0, 0, 0);
            }
            if (--spikeTimer == 0) spikes(level);
        }
        if (rage && --blizzardCd <= 0) {
            blizzardCd = 260;
            blizzardTicks = 80;
            level.playSound(null, this.blockPosition(), SoundEvents.POWDER_SNOW_STEP, SoundSource.HOSTILE, 3.0F, 0.5F);
        }
        if (blizzardTicks > 0) {
            blizzardTicks--;
            for (Player p : BossUtil.playersNear(this, 18)) {
                p.setTicksFrozen(Math.min(p.getTicksFrozen() + 5, 300));
                p.addEffect(new MobEffectInstance(MobEffects.MOVEMENT_SLOWDOWN, 30, 1));
            }
            level.sendParticles(ParticleTypes.SNOWFLAKE, this.getX(), this.getY() + 4, this.getZ(), 30, 10, 3, 10, 0.05);
        }
        if (--blinkCd <= 0 && this.distanceToSqr(t) < 16) {
            blinkCd = 80;
            double a = this.random.nextDouble() * Math.PI * 2;
            Vec3 old = this.position();
            if (this.randomTeleport(t.getX() + Math.cos(a) * 10, this.getY(), t.getZ() + Math.sin(a) * 10, true)) {
                level.sendParticles(ParticleTypes.SNOWFLAKE, old.x, old.y + 2, old.z, 40, 0.6, 1.5, 0.6, 0.05);
                level.playSound(null, this.blockPosition(), SoundEvents.AMETHYST_BLOCK_CHIME, SoundSource.HOSTILE, 2.0F, 0.5F);
            }
        }
    }

    private void spikes(ServerLevel level) {
        Vec3 c = spikeAt;
        for (LivingEntity e : level.getEntitiesOfClass(LivingEntity.class, new net.minecraft.world.phys.AABB(c, c).inflate(2.8, 2, 2.8),
                e -> e != this && e.isAlive())) {
            e.hurt(this.damageSources().mobAttack(this), 14.0F);
            e.setDeltaMovement(e.getDeltaMovement().x, 0.9, e.getDeltaMovement().z);
            e.hurtMarked = true;
            e.addEffect(new MobEffectInstance(MobEffects.MOVEMENT_SLOWDOWN, 80, 2));
            e.setTicksFrozen(Math.min(e.getTicksFrozen() + 120, 300));
        }
        BlockParticleOption ice = new BlockParticleOption(ParticleTypes.BLOCK, Blocks.PACKED_ICE.defaultBlockState());
        for (int i = 0; i < 14; i++) {
            double a = Math.PI * 2 * i / 14;
            for (double h = 0; h < 2.5; h += 0.5) {
                level.sendParticles(ice, c.x + Math.cos(a) * 1.5, c.y + h, c.z + Math.sin(a) * 1.5, 3, 0.1, 0.1, 0.1, 0.1);
            }
        }
        level.sendParticles(ParticleTypes.SNOWFLAKE, c.x, c.y + 1, c.z, 40, 1.5, 1.2, 1.5, 0.1);
        level.playSound(null, BlockPos.containing(c), SoundEvents.GLASS_BREAK, SoundSource.HOSTILE, 2.0F, 0.5F);
        level.playSound(null, BlockPos.containing(c), SoundEvents.AMETHYST_CLUSTER_BREAK, SoundSource.HOSTILE, 2.0F, 0.6F);
    }

    class IceBossGoal extends Goal {
        IceBossGoal() {
            this.setFlags(EnumSet.of(Goal.Flag.MOVE, Goal.Flag.LOOK));
        }

        @Override
        public boolean canUse() {
            LivingEntity t = getTarget();
            return t != null && t.isAlive() && canAttack(t);
        }

        @Override
        public void start() {
            setAggressive(true);
        }

        @Override
        public void stop() {
            setAggressive(false);
        }

        @Override
        public boolean requiresUpdateEveryTick() {
            return true;
        }

        @Override
        public void tick() {
            LivingEntity t = getTarget();
            if (t == null) return;
            getLookControl().setLookAt(t, 30, 30);
            double d = distanceToSqr(t);
            if (++strafeTime > 40) {
                strafeTime = 0;
                strafeDir = -strafeDir;
            }
            if (d > 16 * 16) {
                getNavigation().moveTo(t, 1.0);
            } else {
                getNavigation().stop();
                getMoveControl().strafe(d < 8 * 8 ? -0.6F : 0.0F, 0.5F * strafeDir);
            }
            abilities(t);
        }
    }

    @Override
    protected void dropCustomDeathLoot(DamageSource source, int looting, boolean recentlyHit) {
        super.dropCustomDeathLoot(source, looting, recentlyHit);
        BossUtil.dropRewards(this, ModItems.TIDEFROST_BOW.get(), ModItems.FROST_CORE.get(), ModItems.FROST_FOX_STONE.get());
    }

    @Override
    public boolean causeFallDamage(float dist, float mult, DamageSource source) {
        return false;
    }

    @Override
    protected void customServerAiStep() {
        super.customServerAiStep();
        this.bossEvent.setProgress(this.getHealth() / this.getMaxHealth());
    }

    @Override
    public void startSeenByPlayer(ServerPlayer player) {
        super.startSeenByPlayer(player);
        this.bossEvent.addPlayer(player);
    }

    @Override
    public void stopSeenByPlayer(ServerPlayer player) {
        super.stopSeenByPlayer(player);
        this.bossEvent.removePlayer(player);
    }

    @Override
    public boolean removeWhenFarAway(double dist) {
        return false;
    }

    @Override
    public boolean canChangeDimensions() {
        return false;
    }
}
