package com.mysticarsenal.item;

import com.mysticarsenal.awaken.Awakening;
import com.mysticarsenal.awaken.MysticWeapon;
import net.minecraft.ChatFormatting;
import net.minecraft.network.chat.Component;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResultHolder;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.AbstractArrow;
import net.minecraft.world.item.BowItem;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.entity.projectile.ProjectileUtil;
import net.minecraft.world.item.TooltipFlag;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.EntityHitResult;
import net.minecraft.world.phys.Vec3;
import net.minecraft.world.level.Level;
import com.mysticarsenal.entity.ChronoArrowEntity;

import javax.annotation.Nullable;
import java.util.List;

/**
 * Cung Thoi Gian: mui ten bay mot doan roi dung yen giua khong trung.
 * Ngoi (Shift) + chuot phai de tha tat ca cung luc.
 */
public class ChronoBowItem extends BowItem implements MysticWeapon {
    public static final int MAX_FROZEN = 6;

    public ChronoBowItem(Properties props) {
        super(props);
    }

    @Override
    public InteractionResultHolder<ItemStack> use(Level level, Player player, InteractionHand hand) {
        ItemStack stack = player.getItemInHand(hand);
        if (player.isShiftKeyDown()) {
            List<ChronoArrowEntity> frozen = ChronoArrowEntity.findFrozen(player);
            if (!frozen.isEmpty()) {
                if (!level.isClientSide) {
                    Vec3 target = aimPoint(level, player);
                    for (ChronoArrowEntity arrow : frozen) arrow.release(target);
                    player.getCooldowns().addCooldown(this, Awakening.cd(stack, 10));
                }
                player.swing(hand);
                return InteractionResultHolder.sidedSuccess(stack, level.isClientSide);
            }
        }
        return super.use(level, player, hand);
    }

    /** Diem nguoi choi dang nham toi (khoi hoac sinh vat), toi da 64 block. */
    private static Vec3 aimPoint(Level level, Player player) {
        Vec3 eye = player.getEyePosition();
        Vec3 look = player.getViewVector(1.0F);
        Vec3 end = eye.add(look.scale(64));
        BlockHitResult block = level.clip(new ClipContext(eye, end, ClipContext.Block.COLLIDER, ClipContext.Fluid.NONE, player));
        Vec3 hit = block.getLocation();
        EntityHitResult entity = ProjectileUtil.getEntityHitResult(level, player, eye, hit,
                player.getBoundingBox().expandTowards(look.scale(64)).inflate(1.0),
                e -> !e.isSpectator() && e.isPickable() && !(e instanceof ChronoArrowEntity));
        if (entity != null) {
            hit = entity.getEntity().getBoundingBox().getCenter();
        }
        return hit;
    }

    @Override
    public AbstractArrow customArrow(AbstractArrow original) {
        if (!(original.getOwner() instanceof LivingEntity shooter)) return original;
        ChronoArrowEntity arrow = new ChronoArrowEntity(original.level(), shooter);
        arrow.setBaseDamage(original.getBaseDamage());
        if (shooter instanceof Player p && ChronoArrowEntity.findFrozen(p).size() >= MAX_FROZEN) {
            arrow.setFreezeDelay(-1); // qua nhieu mui ten dang treo: ban thang
        }
        original.discard();
        return arrow;
    }

    @Override
    public boolean isValidRepairItem(ItemStack stack, ItemStack repair) {
        return repair.is(Items.AMETHYST_SHARD);
    }

    @Override
    public void appendHoverText(ItemStack stack, @Nullable Level level, List<Component> tooltip, TooltipFlag flag) {
        tooltip.add(Component.translatable("item.mysticarsenal.chrono_bow.desc1").withStyle(ChatFormatting.GOLD));
        tooltip.add(Component.translatable("item.mysticarsenal.chrono_bow.desc2").withStyle(ChatFormatting.GRAY));
        tooltip.add(Component.translatable("item.mysticarsenal.chrono_bow.desc3").withStyle(ChatFormatting.GRAY));
    }

    @Override
    public boolean isFoil(ItemStack stack) {
        return Awakening.isAwakened(stack) || super.isFoil(stack);
    }

    /** Tha moi mui ten dang treo ve cho ngam (phim G, hoac Shift + chuot phai). */
    public boolean releaseFrozen(net.minecraft.world.entity.player.Player player, ItemStack stack) {
        List<ChronoArrowEntity> frozen = ChronoArrowEntity.findFrozen(player);
        if (frozen.isEmpty()) return false;
        Vec3 target = aimPoint(player.level(), player);
        for (ChronoArrowEntity arrow : frozen) arrow.release(target);
        return true;
    }

    @Override
    public boolean gSkill(net.minecraft.server.level.ServerPlayer player, ItemStack stack) {
        return releaseFrozen(player, stack);
    }

    @Override
    public int gCooldown() {
        return 20;
    }

    @Override
    public void awakenedSkill(net.minecraft.server.level.ServerPlayer player, ItemStack stack) {
        com.mysticarsenal.awaken.PvpSkills.chronoR(player, stack);
    }

    @Override
    public int awakenedCooldown() {
        return 800;
    }
}
