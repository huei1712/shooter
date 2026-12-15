package com.mysticarsenal.boss;

import com.mysticarsenal.ModItems;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerBossEvent;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Mth;
import net.minecraft.world.BossEvent;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.AreaEffectCloud;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.ai.attributes.AttributeSupplier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.ai.goal.LookAtPlayerGoal;
import net.minecraft.world.entity.ai.goal.MeleeAttackGoal;
import net.minecraft.world.entity.ai.goal.WaterAvoidingRandomStrollGoal;
import net.minecraft.world.entity.ai.goal.target.HurtByTargetGoal;
import net.minecraft.world.entity.ai.goal.target.NearestAttackableTargetGoal;
import net.minecraft.world.entity.animal.IronGolem;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.EvokerFangs;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;

/** Moc Than: golem go phu reu. Re cay troi len tu dat, long re giam muc tieu, bao tu doc va tai sinh khi duoi nua mau. */
public class NatureBoss extends IronGolem implements MysticBoss {
    private final ServerBossEvent bossEvent = new ServerBossEvent(Component.translatable("entity.mysticarsenal.nature_boss"),
            BossEvent.BossBarColor.GREEN, BossEvent.BossBarOverlay.NOTCHED_10);
    private int lineCd = 40, cageCd = 120, sporeCd = 60;
    private boolean regrown;

    public NatureBoss(EntityType<? extends NatureBoss> type, Level level) {
        super(type, level);
        this.xpReward = 500;
        this.setPersistenceRequired();
        this.bossEvent.setDarkenScreen(true);
    }

    public static AttributeSupplier.Builder createAttributes() {
        return IronGolem.createAttributes().add(Attributes.MAX_HEALTH, 500).add(Attributes.ATTACK_DAMAGE, 14)
                .add(Attributes.MOVEMENT_SPEED, 0.3).add(Attributes.FOLLOW_RANGE, 48).add(Attributes.ARMOR, 14)
                .add(Attributes.KNOCKBACK_RESISTANCE, 1.0);
    }

    @Override
    protected void registerGoals() {
        this.goalSelector.addGoal(1, new NatureAbilityGoal());
        this.goalSelector.addGoal(2, new MeleeAttackGoal(this, 1.0, true));
        this.goalSelector.addGoal(7, new WaterAvoidingRandomStrollGoal(this, 0.8));
        this.goalSelector.addGoal(8, new LookAtPlayerGoal(this, Player.class, 16.0F));
        this.targetSelector.addGoal(1, new HurtByTargetGoal(this));
        this.targetSelector.addGoal(2, new NearestAttackableTargetGoal<>(this, Player.class, false));
    }

    @Override
    protected InteractionResult mobInteract(Player player, InteractionHand hand) {
        return InteractionResult.PASS; // khong cho sua bang thoi sat
    }

    @Override
    public boolean canBeAffected(MobEffectInstance effect) {
        return effect.getEffect() != MobEffects.POISON && super.canBeAffected(effect);
    }

    private boolean enraged() {
        return this.getHealth() < this.getMaxHealth() / 2;
    }

    @Override
    public boolean hurt(DamageSource source, float amount) {
        boolean r = super.hurt(source, amount);
        // Gai giap: khi noi gian, ke danh can chien bi dam va trung doc
        if (r && enraged() && source.getDirectEntity() instanceof LivingEntity attacker && attacker.distanceToSqr(this) < 25) {
            attacker.hurt(this.damageSources().thorns(this), 3.0F);
            attacker.addEffect(new MobEffectInstance(MobEffects.POISON, 60, 1));
        }
        if (!regrown && enraged() && this.level() instanceof ServerLevel level) {
            regrown = true;
            this.heal(this.getMaxHealth() * 0.15F);
            level.sendParticles(ParticleTypes.HAPPY_VILLAGER, getX(), getY(1.0), getZ(), 60, 1.5, 2, 1.5, 0.1);
            level.playSound(null, this.blockPosition(), SoundEvents.RAVAGER_ROAR, SoundSource.HOSTILE, 2.0F, 0.6F);
        }
        return r;
    }

    private void fang(ServerLevel level, double x, double z, double minY, double maxY, float yaw, int delay) {
        double y = BossUtil.groundY(level, x, z, minY, maxY);
        if (!Double.isNaN(y)) level.addFreshEntity(new EvokerFangs(level, x, y, z, yaw, delay, this));
    }

    private void abilities(LivingEntity t) {
        ServerLevel level = (ServerLevel) this.level();
        boolean rage = enraged();
        double minY = Math.min(t.getY(), this.getY()), maxY = Math.max(t.getY(), this.getY()) + 1;
        if (--lineCd <= 0) {
            lineCd = rage ? 45 : 70;
            float yaw = (float) Mth.atan2(t.getZ() - getZ(), t.getX() - getX());
            for (int i = 0; i < 18; i++) {
                double d = 1.5 + i * 1.25;
                fang(level, getX() + Mth.cos(yaw) * d, getZ() + Mth.sin(yaw) * d, minY, maxY, yaw, i);
            }
            level.playSound(null, this.blockPosition(), SoundEvents.EVOKER_CAST_SPELL, SoundSource.HOSTILE, 1.5F, 0.6F);
        }
        if (--cageCd <= 0) {
            cageCd = rage ? 110 : 160;
            for (int i = 0; i < 12; i++) {
                float a = (float) (Math.PI * 2 * i / 12);
                fang(level, t.getX() + Mth.cos(a) * 2.6, t.getZ() + Mth.sin(a) * 2.6, minY, maxY, a, 0);
            }
            for (int i = 0; i < 6; i++) {
                float a = (float) (Math.PI * 2 * i / 6 + 0.5);
                fang(level, t.getX() + Mth.cos(a) * 1.2, t.getZ() + Mth.sin(a) * 1.2, minY, maxY, a, 12);
            }
            level.playSound(null, this.blockPosition(), SoundEvents.EVOKER_PREPARE_ATTACK, SoundSource.HOSTILE, 1.5F, 0.6F);
        }
        if (rage && --sporeCd <= 0) {
            sporeCd = 150;
            AreaEffectCloud cloud = new AreaEffectCloud(level, t.getX(), t.getY(), t.getZ());
            cloud.setOwner(this);
            cloud.setRadius(3.8F);
            cloud.setDuration(140);
            cloud.setRadiusPerTick(-0.01F);
            cloud.setFixedColor(0x3f9a3a);
            cloud.addEffect(new MobEffectInstance(MobEffects.POISON, 100, 1));
            level.addFreshEntity(cloud);
            level.sendParticles(ParticleTypes.SPORE_BLOSSOM_AIR, t.getX(), t.getY() + 1, t.getZ(), 40, 2, 1, 2, 0);
        }
    }

    class NatureAbilityGoal extends Goal {
        @Override
        public boolean canUse() {
            LivingEntity t = getTarget();
            return t != null && t.isAlive() && canAttack(t);
        }

        @Override
        public boolean requiresUpdateEveryTick() {
            return true;
        }

        @Override
        public void tick() {
            LivingEntity t = getTarget();
            if (t != null) abilities(t);
        }
    }

    @Override
    protected void dropCustomDeathLoot(DamageSource source, int looting, boolean recentlyHit) {
        super.dropCustomDeathLoot(source, looting, recentlyHit);
        BossUtil.dropRewards(this, ModItems.GAIA_STAFF.get(), ModItems.VERDANT_CORE.get(), ModItems.SPIRIT_BEE_STONE.get());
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
