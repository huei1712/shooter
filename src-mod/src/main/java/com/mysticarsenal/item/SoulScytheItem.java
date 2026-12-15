package com.mysticarsenal.item;

import com.mysticarsenal.awaken.Awakening;
import com.mysticarsenal.awaken.MysticWeapon;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.util.Mth;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResultHolder;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.monster.Enemy;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.SwordItem;
import net.minecraft.world.item.Tier;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;
import com.mysticarsenal.entity.SoulWispEntity;

import javax.annotation.Nullable;
import java.util.Comparator;
import java.util.List;

/**
 * Luoi Hai Linh Hon: moi con quai bi giet bang luoi hai cho 1 linh hon (toi da 10).
 * Chuot phai de tha linh hon: chung tu bay di san quai gan nhat.
 */
public class SoulScytheItem extends SwordItem implements MysticWeapon {
    public static final int MAX_SOULS = 10;
    private static final String TAG = "Souls";

    public SoulScytheItem(Tier tier, int damage, float speed, Properties props) {
        super(tier, damage, speed, props);
    }

    public static int getSouls(ItemStack stack) {
        return stack.getTag() == null ? 0 : stack.getTag().getInt(TAG);
    }

    public static void setSouls(ItemStack stack, int souls) {
        stack.getOrCreateTag().putInt(TAG, Mth.clamp(souls, 0, MAX_SOULS));
    }

    @Override
    public InteractionResultHolder<ItemStack> use(Level level, Player player, InteractionHand hand) {
        ItemStack stack = player.getItemInHand(hand);
        int souls = getSouls(stack);
        if (souls <= 0) {
            return InteractionResultHolder.pass(stack);
        }
        if (!level.isClientSide) {
            List<LivingEntity> targets = level.getEntitiesOfClass(LivingEntity.class, player.getBoundingBox().inflate(20),
                    e -> com.mysticarsenal.awaken.Skills.isTarget(player, e) && player.hasLineOfSight(e));
            if (targets.isEmpty()) {
                player.displayClientMessage(Component.translatable("msg.mysticarsenal.no_target").withStyle(ChatFormatting.GRAY), true);
                return InteractionResultHolder.fail(stack);
            }
            targets.sort(Comparator.comparingDouble(e -> e.distanceToSqr(player)));
            for (int i = 0; i < souls; i++) {
                LivingEntity target = targets.get(i % targets.size());
                double a = Math.PI * 2 * i / souls;
                SoulWispEntity wisp = new SoulWispEntity(level, player, target);
                wisp.setPos(player.getX() + Math.cos(a) * 0.9, player.getEyeY() - 0.3, player.getZ() + Math.sin(a) * 0.9);
                wisp.setDeltaMovement(new Vec3(Math.cos(a) * 0.3, 0.35, Math.sin(a) * 0.3));
                level.addFreshEntity(wisp);
            }
            setSouls(stack, 0);
            player.getCooldowns().addCooldown(this, Awakening.cd(stack, 30));
            level.playSound(null, player.getX(), player.getY(), player.getZ(), SoundEvents.SOUL_ESCAPE, SoundSource.PLAYERS, 2.0F, 0.8F);
            level.playSound(null, player.getX(), player.getY(), player.getZ(), SoundEvents.WITHER_SHOOT, SoundSource.PLAYERS, 0.4F, 1.6F);
        }
        player.swing(hand);
        return InteractionResultHolder.sidedSuccess(stack, level.isClientSide);
    }

    @Override
    public boolean shouldCauseReequipAnimation(ItemStack oldStack, ItemStack newStack, boolean slotChanged) {
        return slotChanged || oldStack.getItem() != newStack.getItem();
    }

    @Override
    public void appendHoverText(ItemStack stack, @Nullable Level level, List<Component> tooltip, TooltipFlag flag) {
        tooltip.add(Component.translatable("item.mysticarsenal.soul_scythe.souls", getSouls(stack), MAX_SOULS).withStyle(ChatFormatting.AQUA));
        tooltip.add(Component.translatable("item.mysticarsenal.soul_scythe.desc1").withStyle(ChatFormatting.DARK_AQUA));
        tooltip.add(Component.translatable("item.mysticarsenal.soul_scythe.desc2").withStyle(ChatFormatting.GRAY));
    }

    @Override
    public boolean isFoil(ItemStack stack) {
        return Awakening.isAwakened(stack) || super.isFoil(stack);
    }

    @Override
    public boolean gSkill(net.minecraft.server.level.ServerPlayer player, ItemStack stack) {
        return com.mysticarsenal.awaken.PvpSkills.scytheG(player, stack);
    }

    @Override
    public int gCooldown() {
        return 160;
    }

    @Override
    public void awakenedSkill(net.minecraft.server.level.ServerPlayer player, ItemStack stack) {
        com.mysticarsenal.awaken.PvpSkills.scytheR(player, stack);
    }

    @Override
    public int awakenedCooldown() {
        return 600;
    }
}
