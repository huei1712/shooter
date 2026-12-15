package com.mysticarsenal.item;

import com.mysticarsenal.awaken.Awakening;
import com.mysticarsenal.awaken.MysticWeapon;
import com.mysticarsenal.entity.IceArrowEntity;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.stats.Stats;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResultHolder;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.BowItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.level.Level;

import javax.annotation.Nullable;
import java.util.List;

/** Bang Hai Cung (boss Bang Hau): khong can ten; ten bang no thanh vu bang khi trung. */
public class TidefrostBowItem extends BowItem implements MysticWeapon {
    public TidefrostBowItem(Properties props) {
        super(props);
    }

    @Override
    public InteractionResultHolder<ItemStack> use(Level level, Player player, InteractionHand hand) {
        player.startUsingItem(hand);
        return InteractionResultHolder.consume(player.getItemInHand(hand));
    }

    @Override
    public void releaseUsing(ItemStack stack, Level level, LivingEntity user, int remaining) {
        if (!(user instanceof Player player)) return;
        float power = getPowerForTime(this.getUseDuration(stack) - remaining);
        if (power < 0.1F) return;
        boolean full = power >= 1.0F;
        if (!level.isClientSide) {
            IceArrowEntity arrow = new IceArrowEntity(level, player);
            arrow.shootFromRotation(player, player.getXRot(), player.getYRot(), 0.0F, power * 3.4F, 0.6F);
            double dmg = 4.0 + (full ? 2.0 : 0.0);
            if (player.isInWaterOrRain()) dmg *= 1.25;
            arrow.setBaseDamage(dmg);
            arrow.setCritArrow(full);
            arrow.setNova(full ? 3.5F : 2.5F, full ? 7.0F : 4.0F);
            level.addFreshEntity(arrow);
            stack.hurtAndBreak(1, player, p -> p.broadcastBreakEvent(player.getUsedItemHand()));
        }
        level.playSound(null, player.getX(), player.getY(), player.getZ(), SoundEvents.ARROW_SHOOT, SoundSource.PLAYERS, 1.0F, 1.2F / (level.getRandom().nextFloat() * 0.4F + 1.2F) + power * 0.5F);
        level.playSound(null, player.getX(), player.getY(), player.getZ(), SoundEvents.AMETHYST_BLOCK_CHIME, SoundSource.PLAYERS, 1.0F, 1.5F);
        player.awardStat(Stats.ITEM_USED.get(this));
    }

    @Override
    public boolean isFoil(ItemStack stack) {
        return Awakening.isAwakened(stack) || super.isFoil(stack);
    }

    @Override
    public void appendHoverText(ItemStack stack, @Nullable Level level, List<Component> tooltip, TooltipFlag flag) {
        tooltip.add(Component.translatable("item.mysticarsenal.tidefrost_bow.desc1").withStyle(ChatFormatting.AQUA));
        tooltip.add(Component.translatable("item.mysticarsenal.tidefrost_bow.desc2").withStyle(ChatFormatting.GRAY));
        tooltip.add(Component.translatable("tooltip.mysticarsenal.boss_weapon").withStyle(ChatFormatting.DARK_RED));
    }

    @Override
    public boolean gSkill(net.minecraft.server.level.ServerPlayer player, ItemStack stack) {
        return com.mysticarsenal.awaken.PvpSkills.tidefrostG(player, stack);
    }

    @Override
    public int gCooldown() {
        return 140;
    }

    @Override
    public void awakenedSkill(net.minecraft.server.level.ServerPlayer player, ItemStack stack) {
        com.mysticarsenal.awaken.PvpSkills.tidefrostR(player, stack);
    }

    @Override
    public int awakenedCooldown() {
        return 700;
    }
}
