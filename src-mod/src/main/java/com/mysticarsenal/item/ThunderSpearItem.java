package com.mysticarsenal.item;

import com.mysticarsenal.awaken.Awakening;
import com.mysticarsenal.awaken.MysticWeapon;
import com.google.common.collect.ImmutableMultimap;
import com.google.common.collect.Multimap;
import net.minecraft.ChatFormatting;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.network.chat.Component;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.stats.Stats;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResultHolder;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.ai.attributes.Attribute;
import net.minecraft.world.entity.ai.attributes.AttributeModifier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.AbstractArrow;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.item.UseAnim;
import net.minecraft.world.level.Level;
import com.mysticarsenal.entity.ThunderSpearEntity;

import javax.annotation.Nullable;
import java.util.List;

/**
 * Giao Sam Set: giu chuot phai roi tha de nem. Trung muc tieu thi goi set, set lan sang quai gan do
 * (3 con, troi mua thi 6). Giao tu bay ve tay nguoi nem.
 */
public class ThunderSpearItem extends Item implements MysticWeapon {
    public static final int MIN_CHARGE = 10;
    private final Multimap<Attribute, AttributeModifier> modifiers;

    public ThunderSpearItem(Properties props) {
        super(props);
        this.modifiers = ImmutableMultimap.<Attribute, AttributeModifier>builder()
                .put(Attributes.ATTACK_DAMAGE, new AttributeModifier(BASE_ATTACK_DAMAGE_UUID, "Spear damage", 10.0, AttributeModifier.Operation.ADDITION))
                .put(Attributes.ATTACK_SPEED, new AttributeModifier(BASE_ATTACK_SPEED_UUID, "Spear speed", -2.9, AttributeModifier.Operation.ADDITION))
                .build();
    }

    @Override
    @SuppressWarnings("deprecation")
    public Multimap<Attribute, AttributeModifier> getDefaultAttributeModifiers(EquipmentSlot slot) {
        return slot == EquipmentSlot.MAINHAND ? this.modifiers : super.getDefaultAttributeModifiers(slot);
    }

    @Override
    public boolean hurtEnemy(ItemStack stack, LivingEntity target, LivingEntity attacker) {
        stack.hurtAndBreak(1, attacker, e -> e.broadcastBreakEvent(EquipmentSlot.MAINHAND));
        return true;
    }

    @Override
    public UseAnim getUseAnimation(ItemStack stack) {
        return UseAnim.SPEAR;
    }

    @Override
    public int getUseDuration(ItemStack stack) {
        return 72000;
    }

    @Override
    public int getEnchantmentValue() {
        return 14;
    }

    @Override
    public boolean isValidRepairItem(ItemStack stack, ItemStack repair) {
        return repair.is(Items.COPPER_INGOT);
    }

    @Override
    public InteractionResultHolder<ItemStack> use(Level level, Player player, InteractionHand hand) {
        ItemStack stack = player.getItemInHand(hand);
        if (stack.getDamageValue() >= stack.getMaxDamage() - 1) {
            return InteractionResultHolder.fail(stack);
        }
        player.startUsingItem(hand);
        return InteractionResultHolder.consume(stack);
    }

    @Override
    public void onUseTick(Level level, LivingEntity user, ItemStack stack, int remaining) {
        int used = getUseDuration(stack) - remaining;
        if (level.isClientSide) {
            if (level.random.nextInt(2) == 0) {
                level.addParticle(ParticleTypes.ELECTRIC_SPARK, user.getRandomX(0.8), user.getY(1.1) + level.random.nextDouble() * 0.6,
                        user.getRandomZ(0.8), 0, 0.05, 0);
            }
            if (used == MIN_CHARGE) {
                user.playSound(SoundEvents.TRIDENT_RIPTIDE_1, 0.6F, 1.6F);
            }
        }
    }

    @Override
    public void releaseUsing(ItemStack stack, Level level, LivingEntity user, int remaining) {
        if (!(user instanceof Player player)) return;
        int used = getUseDuration(stack) - remaining;
        if (used < MIN_CHARGE) return;
        if (!level.isClientSide) {
            stack.hurtAndBreak(1, player, p -> p.broadcastBreakEvent(user.getUsedItemHand()));
            ThunderSpearEntity spear = new ThunderSpearEntity(level, player, stack.copy());
            spear.shootFromRotation(player, player.getXRot(), player.getYRot(), 0.0F, 2.8F, 0.8F);
            if (player.getAbilities().instabuild) {
                spear.pickup = AbstractArrow.Pickup.CREATIVE_ONLY;
            }
            level.addFreshEntity(spear);
            level.playSound(null, spear, SoundEvents.TRIDENT_THROW, SoundSource.PLAYERS, 1.0F, 0.8F);
            if (!player.getAbilities().instabuild) {
                player.getInventory().removeItem(stack);
            }
        }
        player.awardStat(Stats.ITEM_USED.get(this));
    }

    @Override
    public void appendHoverText(ItemStack stack, @Nullable Level level, List<Component> tooltip, TooltipFlag flag) {
        tooltip.add(Component.translatable("item.mysticarsenal.thunder_spear.desc1").withStyle(ChatFormatting.YELLOW));
        tooltip.add(Component.translatable("item.mysticarsenal.thunder_spear.desc2").withStyle(ChatFormatting.GRAY));
    }

    @Override
    public boolean isFoil(ItemStack stack) {
        return Awakening.isAwakened(stack) || super.isFoil(stack);
    }

    @Override
    public void awakenedSkill(net.minecraft.server.level.ServerPlayer player, ItemStack stack) {
        // Bao Set: trong 5 giay, set danh lien tuc vao ke dich quanh ban
        for (int i = 0; i < 12; i++) {
            com.mysticarsenal.awaken.Skills.later(i * 8, () -> {
                if (!player.isAlive()) return;
                net.minecraft.server.level.ServerLevel level = player.serverLevel();
                java.util.List<net.minecraft.world.entity.LivingEntity> list = com.mysticarsenal.awaken.Skills.enemies(player, 18);
                if (list.isEmpty()) return;
                net.minecraft.world.entity.LivingEntity t = list.get(level.random.nextInt(list.size()));
                net.minecraft.world.entity.LightningBolt bolt = net.minecraft.world.entity.EntityType.LIGHTNING_BOLT.create(level);
                if (bolt != null) {
                    bolt.moveTo(t.getX(), t.getY(), t.getZ());
                    bolt.setVisualOnly(true);
                    level.addFreshEntity(bolt);
                }
                t.invulnerableTime = 0;
                t.hurt(player.damageSources().indirectMagic(player, player), 12.0F);
                t.addEffect(new net.minecraft.world.effect.MobEffectInstance(net.minecraft.world.effect.MobEffects.MOVEMENT_SLOWDOWN, 40, 2));
            });
        }
        player.serverLevel().playSound(null, player.blockPosition(), net.minecraft.sounds.SoundEvents.TRIDENT_THUNDER, net.minecraft.sounds.SoundSource.PLAYERS, 1.5F, 1.0F);
    }

    @Override
    public int awakenedCooldown() {
        return 600;
    }
}
